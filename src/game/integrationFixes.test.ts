import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSugarOnWorkshopTable,
  adjustGrinderFinenessOnTable,
  beginBodeCoffeeReturn,
  BODE_COFFEE_SERVICE_TIMING,
  clearGroundCoffeeBatchOnTable,
  completeBodeCoffeeService,
  conserveTabletopCoffeeRecipe,
  consumeBodeCoffeeSip,
  crankGrinderOnTable,
  getCoffeeWorkshopAvailability,
  getTabletopWorkshopState,
  hasAuthorialDrinkIdentity,
  isWorkshopBrewActive,
  pourKettleIntoWorkshopCup,
  rebrewSavedCoffeeOnTable,
  REQUIRED_BREW_DOSE_GRAMS,
  selectSavedCoffeeRecipeForWorkshop,
  selectWorkshopGrainOnTable,
  selectWorkshopVesselOnTable,
  setWorkshopAromaOnTable,
  startBodeCoffeeService,
  stirCupOnWorkshopTable,
} from './coffeeWorkshop';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  requestOrRefillCoffeeInEncounter001,
  sipCupInEncounter001,
} from './encounter001';
import { createCoffeeDrink, refillBule } from './simulation';
import { sipCoffeeInActiveMorning } from './mornings';
import { sipCoffeeInPortal1Morning } from './morningsPortal1';
import { createBodeCoffeeServiceCoordinator } from './bodeServiceCoordinator';
import { saveCorrespondenceDraft } from './correspondence';
import { createExperienceClock } from './experienceClock';
import {
  executeKettlePourStepCommand,
  executeKettleTiltCommand,
} from './kettlePourCommand';
import { transferKettleLiquidToCup } from './liquidTransfer';
import {
  getAutonomousCafeIntervalMs,
  isBlackCatPresentInCafe,
  moveHeldKettle,
  pickUpKettle,
  selectNextAutonomousCatBehavior,
  selectUnifiedBodeActing,
  stepFreeKettlePour,
  tiltKettleForPour,
} from './livingWorld';
import {
  buildPersistentMaterialCatalog,
  relocatePersistentObject,
} from './materialObjects';
import type { StorageLike } from './settings';
import {
  createInitialWorldState,
  hydrateWorldState,
  SAVE_SLOTS_INDEX_KEY,
  saveWorldToSlot,
} from './storage';
import type { WorldState } from './types';
import {
  exportFullPersonalBackupAsJson,
  exportPersonalWritingsAsJson,
  savePersonalJar003,
  setUltimoGoleDraft,
} from './ultimoGole';
import {
  createIsolatedRevisitSession,
  departCurrentVisit,
  exitIsolatedRevisitSession,
  returnToSameVisitFromFarewell,
} from './visitLifecycle';
import {
  getCupRimOpeningRect,
  getSpoonTipPoint,
  getSugarBowlOpeningRect,
  resolveSpoonUtensilContact,
} from './workshopUtensilGeometry';

function createWorkshopReadyWorld(): WorldState {
  const base = createInitialWorldState();
  return {
    ...base,
    encounter001: {
      ...base.encounter001,
      coffeeServedInEncounter: true,
    },
    tableObjects: {
      ...base.tableObjects,
      bule: {
        ...base.tableObjects.bule,
        kettleContent: { kind: 'water' },
      },
    },
  };
}

class FaultyMemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  public failOnKey: string | null = null;
  public failAllWritesAfterFirstError = false;
  private hasFailed = false;

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    if (this.failAllWritesAfterFirstError && this.hasFailed) {
      throw new Error(`Persistent storage failure during rollback on ${key}`);
    }
    if (this.failOnKey && key === this.failOnKey) {
      this.hasFailed = true;
      throw new Error(`Simulated failure on ${key}`);
    }
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    if (this.failAllWritesAfterFirstError && this.hasFailed) {
      throw new Error(`Persistent removeItem failure during rollback on ${key}`);
    }
    this.map.delete(key);
  }
}

test('§1 Transferência de líquido: conservação estrita de volume, zero criação com bule vazio e mistura térmica proporcional', () => {
  // 1. Empty kettle -> zero transfer
  const emptyRes = transferKettleLiquidToCup({
    buleFill: 0,
    buleHeat: 0.9,
    cupFill: 0.1,
    cupHeat: 0.4,
    desiredCupFraction: 0.3,
  });
  assert.equal(emptyRes.transferredCupFraction, 0);
  assert.equal(emptyRes.nextBuleFill, 0);
  assert.equal(emptyRes.nextCupFill, 0.1);
  assert.equal(emptyRes.nextCupHeat, 0.4);

  // 2. Partial kettle -> strictly clamped to available kettle volume
  const partialRes = transferKettleLiquidToCup({
    buleFill: 0.12,
    buleHeat: 0.85,
    cupFill: 0.2,
    cupHeat: 0.2,
    desiredCupFraction: 0.4,
  });
  assert.ok(Math.abs(partialRes.transferredCupFraction - 0.12) < 1e-6);
  assert.equal(partialRes.nextBuleFill, 0);
  assert.ok(Math.abs(partialRes.nextCupFill - 0.32) < 1e-6);

  // 3. Near-full cup -> strictly clamped to cup free capacity; volume conserved
  const nearFullRes = transferKettleLiquidToCup({
    buleFill: 0.6,
    buleHeat: 0.9,
    cupFill: 0.88,
    cupHeat: 0.5,
    desiredCupFraction: 0.3,
  });
  assert.ok(Math.abs(nearFullRes.transferredCupFraction - 0.12) < 1e-6);
  assert.ok(Math.abs(nearFullRes.nextCupFill - 1) < 1e-6);
  assert.ok(Math.abs(nearFullRes.nextBuleFill - 0.48) < 1e-6);
  assert.ok(
    Math.abs(nearFullRes.nextBuleFill + nearFullRes.nextCupFill - (0.6 + 0.88)) < 1e-6
  );

  // 4. Cold kettle stays cold (no 0.3 or 0.65 floor!) & proportional temperature blend
  const coldBlend = transferKettleLiquidToCup({
    buleFill: 0.8,
    buleHeat: 0.15,
    cupFill: 0,
    cupHeat: 0.9,
    desiredCupFraction: 0.4,
  });
  assert.ok(Math.abs(coldBlend.nextCupHeat - 0.15) < 1e-6);

  const halfBlend = transferKettleLiquidToCup({
    buleFill: 0.8,
    buleHeat: 0.8,
    cupFill: 0.5,
    cupHeat: 0.2,
    desiredCupFraction: 0.5,
  });
  assert.ok(Math.abs(halfBlend.nextCupHeat - 0.5) < 1e-6);

  // 5. Workshop pour uses real kettle heat & fill without fabricating liquid
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0, heat: 0.12 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  const emptyWorkshopPour = pourKettleIntoWorkshopCup(world, 0.28);
  assert.equal(emptyWorkshopPour.transferred, 0);
  assert.equal(emptyWorkshopPour.world.tableObjects.xicara.fill, 0);

  // Cold kettle in workshop stays cold (after grinding required 8 g dose)
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.5, heat: 0.15 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.15 },
    },
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  const coldWorkshopPour = pourKettleIntoWorkshopCup(world, 0.25);
  assert.ok(Math.abs(coldWorkshopPour.transferred - 0.25) < 1e-6);
  assert.ok(Math.abs(coldWorkshopPour.world.tableObjects.bule.fill - 0.25) < 1e-6);
  assert.ok(Math.abs(coldWorkshopPour.world.tableObjects.xicara.heat - 0.15) < 1e-6);

  // 6. Free kettle pour shares same conservation & stops when dtSec=0 or cup moves away
  let freeWorld = createInitialWorldState();
  freeWorld = {
    ...freeWorld,
    encounter001: { ...freeWorld.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...freeWorld.tableObjects,
      bule: { ...freeWorld.tableObjects.bule, fill: 0.5, heat: 0.18 },
      xicara: { ...freeWorld.tableObjects.xicara, fill: 0.1, heat: 0.18 },
    },
  };
  freeWorld = pickUpKettle(freeWorld).world;
  freeWorld = moveHeldKettle(
    freeWorld,
    freeWorld.tableObjects.xicara.x + 20,
    freeWorld.tableObjects.xicara.y - 10
  ).world;
  freeWorld = tiltKettleForPour(freeWorld, true).world;

  const zeroDt = stepFreeKettlePour(freeWorld, 0);
  assert.equal(zeroDt.transferred, 0);

  const stepped = stepFreeKettlePour(freeWorld, 0.2);
  assert.ok(stepped.transferred > 0);
  assert.ok(
    Math.abs(
      stepped.world.tableObjects.bule.fill + stepped.world.tableObjects.xicara.fill - 0.6
    ) < 1e-6
  );
  assert.ok(stepped.world.tableObjects.xicara.heat < 0.25, 'Cold kettle must not clamp heat to 0.3 or 0.65');
});

test('§2 Separação de insumos da próxima infusão vs xícara existente + dose real do moedor', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'cinza_antiga').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.5).world;
  const originalDrink = world.currentDrink;
  assert.ok(originalDrink);
  assert.equal(originalDrink.grain, 'cinza_antiga');

  // Changing grain, vessel, aroma, or fineness for the NEXT brew MUST NOT mutate existing currentDrink!
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = selectWorkshopVesselOnTable(world, 'barro_escuro').world;
  world = setWorkshopAromaOnTable(world, 'cardamomo', true).world;
  assert.equal(world.currentDrink?.grain, 'cinza_antiga');
  assert.equal(world.currentDrink?.vessel, originalDrink.vessel);

  // Turning grinder crank increments grindTurns & groundCoffeeGrams WITHOUT altering or wrapping grindFineness
  const finenessBefore = world.coffeeWorkshopTable!.grindFineness;
  const gramsBefore = world.coffeeWorkshopTable!.groundCoffeeGrams ?? 0;
  for (let i = 0; i < 5; i += 1) {
    world = crankGrinderOnTable(world, 'turn').world;
  }
  assert.equal(world.coffeeWorkshopTable!.grindFineness, finenessBefore);
  assert.equal(world.coffeeWorkshopTable!.groundCoffeeGrams, gramsBefore + 20);
  assert.equal(world.currentDrink?.grain, 'cinza_antiga');

  // Adding sugar & stirring modifies ONLY sugar/stirred on existing cup/drink
  world = addSugarOnWorkshopTable(world).world;
  assert.equal(world.currentDrink?.grain, 'cinza_antiga');
  assert.equal(world.currentDrink?.sugarScoops, 1);
  assert.equal(world.currentDrink?.stirred, false);
  world = stirCupOnWorkshopTable(world).world;
  assert.equal(world.currentDrink?.stirred, true);
  assert.equal(world.currentDrink?.grain, 'cinza_antiga');
});

test('§3 Conservação de receita separada do preparo: recusa xícara vazia e preserva atributos reais sem mutar xícara', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  const emptyConserve = conserveTabletopCoffeeRecipe(world, 'Vazio');
  assert.equal(emptyConserve.ok, false);
  assert.equal(emptyConserve.drink, null);
  assert.equal(emptyConserve.world.tableObjects.xicara.fill, 0);
  assert.equal(emptyConserve.world.savedDrinks.length, world.savedDrinks.length);

  // Pour a REAL cold unstirred cup, then conserve: cup must NOT be mutated and saved recipe preserves cold heat
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.6, heat: 0.16 },
    },
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.4).world;
  world = addSugarOnWorkshopTable(world).world;
  const fillBefore = world.tableObjects.xicara.fill;
  const heatBefore = world.tableObjects.xicara.heat;

  const saved = conserveTabletopCoffeeRecipe(world, 'Café frio real');
  assert.equal(saved.ok, true);
  assert.ok(saved.drink);
  assert.equal(saved.world.tableObjects.xicara.fill, fillBefore);
  assert.equal(saved.world.tableObjects.xicara.heat, heatBefore);
  assert.ok(saved.drink.initialHeat < 0.25, 'Saved recipe must preserve real cold heat');
  assert.equal(saved.drink.stirred, false);
  assert.equal(saved.drink.sugarScoops, 1);
});

test('§5 Entrega ao Bode em 3 fases: trava concorrência, usa bebida real da xícara, sem piso 0.08 ao beber', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.8, heat: 0.88 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2, x: 520, y: 420 },
    },
    currentDrink: null,
  };
  // Brew small 0.10 cup with meia_noite, then switch NEXT-BREW grain to cinza_antiga
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.1).world;
  world = selectWorkshopGrainOnTable(world, 'cinza_antiga').world;

  // Phase 1: start service -> cup moves, 0 liquid deducted yet, concurrent service blocked, evaluates real meia_noite drink
  const started = startBodeCoffeeService(world);
  assert.equal(started.accepted, true);
  assert.equal(started.world.bodeCoffeeService?.phase, 'delivering');
  assert.equal(started.world.tableObjects.xicara.fill, 0.1);
  assert.match(started.reaction, /torra escura|meia-noite|escura/i);

  const concurrent = startBodeCoffeeService(started.world);
  assert.equal(concurrent.accepted, false);

  // Phase 2: consume sip -> 0.10 cup goes cleanly to 0 (NO artificial 0.08 floor!)
  const afterSip = consumeBodeCoffeeSip(started.world).world;
  assert.equal(afterSip.bodeCoffeeService?.phase, 'drinking');
  assert.equal(afterSip.tableObjects.xicara.fill, 0);

  // Phase 3: complete -> cup returns to origin (520, 420) and unlocks
  const done = completeBodeCoffeeService(afterSip).world;
  assert.equal(done.bodeCoffeeService, null);
  assert.equal(done.tableObjects.xicara.x, 520);
  assert.equal(done.tableObjects.xicara.y, 420);
  assert.equal(done.servedBodeCount, 1);
});

test('§6 Atuação autônoma coordenada: respeita travas de pausa/revelação/serviço/manipulação e presença do gato', () => {
  const baseInput = {
    episodeId: '004' as const,
    stepId: 'm004_permanencia',
    basePose: 'repouso' as const,
    currentActivityId: null,
    lastActivityId: null,
    isTextRevealing: false,
    isDwellingInSilence: true,
    isFreeLingering: true,
    framing: 'plano_encontro' as const,
    isPouring: false,
  };

  assert.equal(selectUnifiedBodeActing({ ...baseInput, isPaused: true }), null);
  assert.equal(selectUnifiedBodeActing({ ...baseInput, isTextRevealing: true }), null);
  assert.equal(selectUnifiedBodeActing({ ...baseInput, isCoffeeServiceActive: true }), null);
  assert.equal(selectUnifiedBodeActing({ ...baseInput, isManipulatingObject: true }), null);
  assert.equal(selectUnifiedBodeActing({ ...baseInput, hasProtectedManifestation: true }), null);

  const activeChoice = selectUnifiedBodeActing(baseInput);
  assert.ok(activeChoice);

  // Variable intervals
  const t0 = getAutonomousCafeIntervalMs(0, true);
  const t1 = getAutonomousCafeIntervalMs(1, true);
  assert.notEqual(t0, t1);

  // Black cat only roams when present in café
  const openGuards = {
    isPaused: false,
    isTextRevealing: false,
    hasProtectedManifestation: false,
    isCoffeeServiceActive: false,
    isManipulatingObject: false,
  };
  const earlyWorld = createInitialWorldState();
  assert.equal(isBlackCatPresentInCafe(earlyWorld), false);
  assert.equal(selectNextAutonomousCatBehavior(earlyWorld, null, openGuards), null);

  const catWorld = {
    ...earlyWorld,
    dramaturgia: { ...earlyWorld.dramaturgia, completedEpisodes: ['001', '002', '003', '004'] as ('001' | '002' | '003' | '004')[] },
  };
  assert.equal(isBlackCatPresentInCafe(catWorld), true);
  const firstCat = selectNextAutonomousCatBehavior(catWorld, null, openGuards);
  assert.ok(firstCat);
  const secondCat = selectNextAutonomousCatBehavior(catWorld, firstCat.id, openGuards);
  assert.ok(secondCat);
  assert.notEqual(secondCat.id, firstCat.id, 'Autonomous cat behavior must not immediately repeat');
  assert.equal(
    selectNextAutonomousCatBehavior(catWorld, firstCat.id, { ...openGuards, isPaused: true }),
    null
  );
});

test('§7 Posição espacial de objetos pessoais persiste entre salvamento/hidratação com identidade única', () => {
  let world = createInitialWorldState();
  world = savePersonalJar003(world, 'Chuva fina', 'gaveta', '');
  world = relocatePersistentObject(world, 'vestigio_frasco_003', 'mesa', { x: 0.72, y: 0.31 });

  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(world)));
  const catalog = buildPersistentMaterialCatalog(hydrated);
  const jars = catalog.filter((o) => o.id === 'vestigio_frasco_003');
  assert.equal(jars.length, 1, 'Object must never duplicate on spatial relocation');
  assert.equal(jars[0].location, 'mesa');
  assert.ok(Math.abs(jars[0].spatialPos.x - 0.72) < 1e-4);
  assert.ok(Math.abs(jars[0].spatialPos.y - 0.31) < 1e-4);
});

test('§8 Temporizadores com pausa: 2400 ms -> 1000 ms ativo -> 5000 ms pausado -> retoma sem reiniciar (dispara aos 1400 ms)', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let fired = 0;
  clock.setTimeout(() => {
    fired += 1;
  }, 2400);

  clock.advanceVirtualMs(1000);
  assert.equal(fired, 0);

  clock.setPaused(true);
  clock.advanceVirtualMs(5000);
  assert.equal(fired, 0, 'Must never fire during 5000 ms pause');

  clock.setPaused(false);
  clock.advanceVirtualMs(1300);
  assert.equal(fired, 0, 'Must not fire before full 1400 ms remaining elapses');

  clock.advanceVirtualMs(100);
  assert.equal(fired, 1, 'Must fire at exact 1400 ms remaining active time without resetting to 2400 ms');
});

test('§9 Rollback verificado no salvamento: distingue rollback íntegro verificado de falha também na restauração', () => {
  // Case A: rollback succeeds and verifies all 4 keys
  const storageOk = new FaultyMemoryStorage();
  const baseWorld = createInitialWorldState();
  baseWorld.playerNotes = 'Estado íntegro A';
  assert.equal(saveWorldToSlot('slot_1', baseWorld, { storage: storageOk }).ok, true);

  storageOk.failOnKey = SAVE_SLOTS_INDEX_KEY;
  const failVerified = saveWorldToSlot(
    'slot_2',
    { ...baseWorld, playerNotes: 'Novo que falha' },
    { storage: storageOk }
  );
  assert.equal(failVerified.ok, false);
  assert.equal(failVerified.recoveryVerified, true);
  assert.match(failVerified.error ?? '', /último salvamento íntegro foi preservado/i);

  // Case B: rollback itself fails -> MUST report recoveryVerified: false and NEVER claim preservation!
  const storageBroken = new FaultyMemoryStorage();
  assert.equal(saveWorldToSlot('slot_1', baseWorld, { storage: storageBroken }).ok, true);
  storageBroken.failOnKey = SAVE_SLOTS_INDEX_KEY;
  storageBroken.failAllWritesAfterFirstError = true;

  const failUnverified = saveWorldToSlot(
    'slot_2',
    { ...baseWorld, playerNotes: 'Falha dupla' },
    { storage: storageBroken }
  );
  assert.equal(failUnverified.ok, false);
  assert.equal(failUnverified.recoveryVerified, false);
  assert.doesNotMatch(failUnverified.error ?? '', /último salvamento íntegro foi preservado/i);
  assert.match(failUnverified.error ?? '', /não foi possível confirmar/i);
});

test('§10 Backup completo inclui rascunhos pessoais; exportação comum omite rascunhos íntimos', () => {
  let world = createInitialWorldState();
  world = setUltimoGoleDraft(world, '001', {
    prompt001A: 'Silêncio',
    prompt001B: '',
    body001: 'RASCUNHO_INTIMO_EPISODIO_001',
  });
  world = saveCorrespondenceDraft(world, {
    title: 'Carta inacabada',
    body: 'RASCUNHO_CARTA_NAO_ENVIADA',
    location: 'gaveta',
    waxColor: 'bordo',
    foldLevel: 0,
    inEnvelope: false,
    sealed: false,
  });

  const openJsonStr = exportPersonalWritingsAsJson(world);
  assert.doesNotMatch(openJsonStr, /RASCUNHO_INTIMO_EPISODIO_001/);
  assert.doesNotMatch(openJsonStr, /RASCUNHO_CARTA_NAO_ENVIADA/);

  const fullBackupStr = exportFullPersonalBackupAsJson(world);
  const fullBackup = JSON.parse(fullBackupStr);
  assert.match(fullBackupStr, /RASCUNHO_INTIMO_EPISODIO_001/);
  assert.match(fullBackupStr, /RASCUNHO_CARTA_NAO_ENVIADA/);
  assert.ok(fullBackup.rascunhosPorEpisodio?.['001']);
  assert.equal(fullBackup.rascunhoCorrespondencia?.title, 'Carta inacabada');
});

// ============================================================================
// Correções da integração material (§1 – §10) — 12 testes obrigatórios
// ============================================================================

test('§10.1 Conservar receita via Xícara 008 (conserveTabletopCoffeeRecipe) sem alterar bebida nem xícara', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.85, heat: 0.62 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'raiz_funda').world;
  world = selectWorkshopVesselOnTable(world, 'barro_escuro').world;
  world = setWorkshopAromaOnTable(world, 'cardamomo', true).world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.45).world;
  world = addSugarOnWorkshopTable(world).world;

  const xicaraBefore = { ...world.tableObjects.xicara };
  const buleBefore = { ...world.tableObjects.bule };
  const drinkBefore = { ...world.currentDrink! };

  // Alterar seletores da oficina para próxima infusão não pode contaminar a receita da xícara atual
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = selectWorkshopVesselOnTable(world, 'vidro_espesso').world;

  const conserved = conserveTabletopCoffeeRecipe(world, 'Infusão da Xícara 008', 'Nota íntima da manhã');
  assert.equal(conserved.ok, true);
  assert.ok(conserved.drink);
  assert.equal(conserved.drink.name, 'Infusão da Xícara 008');
  assert.equal(conserved.drink.bodyNote, 'Nota íntima da manhã');
  assert.equal(conserved.drink.grain, drinkBefore.grain);
  assert.equal(conserved.drink.vessel, drinkBefore.vessel);
  assert.equal(conserved.drink.aroma, drinkBefore.aroma);
  assert.equal(conserved.drink.aromaInfusion, true);
  assert.equal(conserved.drink.sugarScoops, 1);
  assert.equal(conserved.drink.stirred, false);
  // Xícara e bule permanecem absolutamente inalterados
  assert.deepEqual(conserved.world.tableObjects.xicara, xicaraBefore);
  assert.deepEqual(conserved.world.tableObjects.bule, buleBefore);
});

test('§10.2 Recusar conservação com xícara vazia mesmo com bule cheio', () => {
  let world = createInitialWorldState();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 1, heat: 0.94 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  const buleFillBefore = world.tableObjects.bule.fill;
  const savedCountBefore = world.savedDrinks.length;

  const res = conserveTabletopCoffeeRecipe(world, 'Café inexistente', 'Bule cheio mas xícara vazia');
  assert.equal(res.ok, false);
  assert.equal(res.drink, null);
  assert.equal(res.world.tableObjects.xicara.fill, 0);
  assert.equal(res.world.tableObjects.bule.fill, buleFillBefore);
  assert.equal(res.world.savedDrinks.length, savedCountBefore);
});

test('§10.3 Selecionar receita anterior sem encher xícara, aquecer bule nem alterar currentDrink', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.88 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = selectWorkshopVesselOnTable(world, 'barro_escuro').world;
  world = setWorkshopAromaOnTable(world, 'cedro_fumaca', true).world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.5).world;
  const saved = conserveTabletopCoffeeRecipe(world, 'Receita Noturna', 'Salva para depois');
  assert.equal(saved.ok, true);
  world = saved.world;

  // Agora deixar a xícara vazia e o bule quase frio, e selecionar a receita salva
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.3, heat: 0.14 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.18, sugarScoops: 0, stirred: true },
    },
    currentDrink: null,
  };

  const selectedA = selectSavedCoffeeRecipeForWorkshop(world, saved.drink!.id);
  const selectedB = rebrewSavedCoffeeOnTable(world, saved.drink!.id);
  for (const selected of [selectedA, selectedB]) {
    assert.ok(selected.drink);
    assert.equal(selected.world.tableObjects.xicara.fill, 0);
    assert.equal(selected.world.tableObjects.xicara.heat, 0.18);
    assert.equal(selected.world.tableObjects.bule.fill, 0.3);
    assert.equal(selected.world.tableObjects.bule.heat, 0.14);
    assert.equal(selected.world.currentDrink, null);
    assert.equal(selected.world.coffeeWorkshopTable?.grain, 'meia_noite');
    assert.equal(selected.world.coffeeWorkshopTable?.vessel, 'barro_escuro');
    assert.equal(selected.world.coffeeWorkshopTable?.aroma, 'cedro_fumaca');
    assert.equal(selected.world.coffeeWorkshopTable?.aromaInfusion, true);
  }
});

test('§10.4 Bloquear preparo de novo café sem dose moída (8 g) e consumir 8 g uma única vez ao preparar', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  assert.equal(REQUIRED_BREW_DOSE_GRAMS, 8);

  // 0 g moído -> bloqueia antes de consumir água do bule
  const blocked0 = pourKettleIntoWorkshopCup(world, 0.35);
  assert.equal(blocked0.transferred, 0);
  assert.equal(blocked0.stoppedReason, 'insufficient_grounds');
  assert.equal(blocked0.world.tableObjects.bule.fill, 0.9);
  assert.equal(blocked0.world.tableObjects.xicara.fill, 0);
  assert.equal(blocked0.world.currentDrink, null);

  // 1 volta (4 g) -> ainda insuficiente
  world = crankGrinderOnTable(world, 'turn').world;
  assert.equal(world.coffeeWorkshopTable?.groundCoffeeGrams, 4);
  const blocked4 = pourKettleIntoWorkshopCup(world, 0.35);
  assert.equal(blocked4.transferred, 0);
  assert.equal(blocked4.stoppedReason, 'insufficient_grounds');
  assert.equal(blocked4.world.tableObjects.bule.fill, 0.9);
  assert.equal(blocked4.world.coffeeWorkshopTable?.groundCoffeeGrams, 4);

  // 2ª volta (8 g) + 3ª volta (12 g) -> agora despejar consome exatamente 8 g UMA VEZ (restam 4 g)
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  assert.equal(world.coffeeWorkshopTable?.groundCoffeeGrams, 12);

  const firstPour = pourKettleIntoWorkshopCup(world, 0.35);
  assert.ok(firstPour.transferred > 0);
  assert.equal(firstPour.stoppedReason, 'none');
  assert.equal(firstPour.world.coffeeWorkshopTable?.groundCoffeeGrams, 4);
  assert.ok(firstPour.world.currentDrink);

  // Completar a mesma xícara NÃO exige nem consome novos 8 g
  const topUp = pourKettleIntoWorkshopCup(firstPour.world, 0.25);
  assert.ok(topUp.transferred > 0);
  assert.equal(topUp.world.coffeeWorkshopTable?.groundCoffeeGrams, 4);
});

test('§10.5 Estabelecimento correto de identidade da bebida no preparo manual vs servir café já coado do bule', () => {
  // Caso A: preparo manual na oficina (workshopBrewMode: true) exige 8 g e grava identidade real da bebida
  let workshopWorld = createInitialWorldState();
  workshopWorld = {
    ...workshopWorld,
    encounter001: { ...workshopWorld.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...workshopWorld.tableObjects,
      bule: {
        ...workshopWorld.tableObjects.bule,
        fill: 0.9,
        heat: 0.92,
        kettleContent: { kind: 'water' },
      },
      xicara: { ...workshopWorld.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  workshopWorld = selectWorkshopGrainOnTable(workshopWorld, 'meia_noite').world;
  workshopWorld = selectWorkshopVesselOnTable(workshopWorld, 'barro_escuro').world;
  workshopWorld = setWorkshopAromaOnTable(workshopWorld, 'cardamomo', true).world;
  workshopWorld = pickUpKettle(workshopWorld).world;
  workshopWorld = moveHeldKettle(
    workshopWorld,
    workshopWorld.tableObjects.xicara.x + 20,
    workshopWorld.tableObjects.xicara.y - 10
  ).world;
  workshopWorld = tiltKettleForPour(workshopWorld, true).world;

  // Sem moer 8 g: bloqueado sem descontar bule
  const manualBlocked = stepFreeKettlePour(workshopWorld, 0.3, { workshopBrewMode: true });
  assert.equal(manualBlocked.transferred, 0);
  assert.equal(manualBlocked.stoppedReason, 'insufficient_grounds');
  assert.equal(manualBlocked.world.tableObjects.bule.fill, 0.9);
  assert.equal(manualBlocked.world.currentDrink, null);

  // Moer 8 g e despejar manualmente: estabelece identidade da bebida e consome 8 g uma vez
  workshopWorld = crankGrinderOnTable(workshopWorld, 'turn').world;
  workshopWorld = crankGrinderOnTable(workshopWorld, 'turn').world;
  const manualBrew = stepFreeKettlePour(workshopWorld, 0.3, { workshopBrewMode: true });
  assert.ok(manualBrew.transferred > 0);
  assert.equal(manualBrew.world.coffeeWorkshopTable?.groundCoffeeGrams, 0);
  assert.equal(manualBrew.world.currentDrink?.grain, 'meia_noite');
  assert.equal(manualBrew.world.currentDrink?.vessel, 'barro_escuro');
  assert.equal(manualBrew.world.currentDrink?.aroma, 'cardamomo');
  assert.equal(manualBrew.world.currentDrink?.aromaInfusion, true);

  // Caso B: servir café já coado do bule na mesa comum (default, sem workshopBrewMode) NÃO exige moagem
  let mesaWorld = createInitialWorldState();
  mesaWorld = {
    ...mesaWorld,
    encounter001: { ...mesaWorld.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...mesaWorld.tableObjects,
      bule: { ...mesaWorld.tableObjects.bule, fill: 0.8, heat: 0.85 },
      xicara: { ...mesaWorld.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  mesaWorld = pickUpKettle(mesaWorld).world;
  mesaWorld = moveHeldKettle(
    mesaWorld,
    mesaWorld.tableObjects.xicara.x + 20,
    mesaWorld.tableObjects.xicara.y - 10
  ).world;
  mesaWorld = tiltKettleForPour(mesaWorld, true).world;

  const servedAlreadyBrewed = stepFreeKettlePour(mesaWorld, 0.25);
  assert.ok(servedAlreadyBrewed.transferred > 0);
  assert.equal(servedAlreadyBrewed.stoppedReason, 'none');
  assert.ok(servedAlreadyBrewed.world.tableObjects.xicara.fill > 0);
  assert.ok(servedAlreadyBrewed.world.tableObjects.bule.fill < 0.8);
});

test('§10.6 Recuperação da posição da xícara (originCupPos) ao carregar serviço interrompido', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2, x: 540, y: 430 },
    },
    currentDrink: null,
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.5).world;

  const started = startBodeCoffeeService(world);
  assert.equal(started.accepted, true);
  assert.notEqual(started.world.tableObjects.xicara.x, 540);
  assert.notEqual(started.world.tableObjects.xicara.y, 430);

  // Simular salvamento e carregamento no meio da fase 'delivering'
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(started.world)));
  assert.equal(hydrated.bodeCoffeeService, null);
  assert.equal(hydrated.tableObjects.xicara.x, 540);
  assert.equal(hydrated.tableObjects.xicara.y, 430);
  assert.equal(hydrated.tableObjects.xicara.fill, started.world.tableObjects.xicara.fill);
});

test('§10.7 Ausência de consumo duplicado de gole após recarregamento pós-gole', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2, x: 515, y: 415 },
    },
    currentDrink: null,
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.6).world;

  const started = startBodeCoffeeService(world);
  const afterSip = consumeBodeCoffeeSip(started.world).world;
  assert.equal(afterSip.bodeCoffeeService?.sipConsumed, true);
  const fillAfterSingleSip = afterSip.tableObjects.xicara.fill;
  assert.ok(fillAfterSingleSip < 0.6);

  // Carregar o estado interrompido após o gole NÃO pode descontar um segundo gole
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(afterSip)));
  assert.equal(hydrated.bodeCoffeeService, null);
  assert.equal(hydrated.tableObjects.xicara.fill, fillAfterSingleSip);
  assert.equal(hydrated.tableObjects.xicara.x, 515);
  assert.equal(hydrated.tableObjects.xicara.y, 415);

  // Mesmo se consumeBodeCoffeeSip for chamado de novo sobre o estado pós-gole, é idempotente
  const secondSipAttempt = consumeBodeCoffeeSip(afterSip);
  assert.equal(secondSipAttempt.world.tableObjects.xicara.fill, fillAfterSingleSip);
});

test('§10.8 Cancelamento real de temporizadores via BodeCoffeeServiceCoordinator ao trocar de partida/sessão', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let liveWorld = createWorkshopReadyWorld();
  liveWorld = {
    ...liveWorld,
    tableObjects: {
      ...liveWorld.tableObjects,
      bule: { ...liveWorld.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...liveWorld.tableObjects.xicara, fill: 0, heat: 0.2, x: 525, y: 418 },
    },
    currentDrink: null,
  };
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = pourKettleIntoWorkshopCup(liveWorld, 0.5).world;
  const fillBeforeOffer = liveWorld.tableObjects.xicara.fill;

  let sipAudioCount = 0;
  let returnAudioCount = 0;
  const coordinator = createBodeCoffeeServiceCoordinator(clock, {
    getWorld: () => liveWorld,
    setWorld: (u) => {
      liveWorld = typeof u === 'function' ? u(liveWorld) : u;
    },
    onSipAudio: () => {
      sipAudioCount += 1;
    },
    onReturnAudio: () => {
      returnAudioCount += 1;
    },
  });

  const started = coordinator.start();
  assert.equal(started.accepted, true);
  assert.equal(liveWorld.bodeCoffeeService?.phase, 'delivering');
  assert.equal(coordinator.hasPendingTimers(), true);

  clock.advanceVirtualMs(600);
  // Troca de partida antes de drinkAtMs -> cancela temporizadores e normaliza o estado
  coordinator.cancelActiveAndNormalizeLive(true);
  assert.equal(coordinator.hasPendingTimers(), false);
  assert.equal(liveWorld.bodeCoffeeService, null);
  assert.equal(liveWorld.tableObjects.xicara.x, 525);
  assert.equal(liveWorld.tableObjects.xicara.y, 418);
  assert.equal(liveWorld.tableObjects.xicara.fill, fillBeforeOffer);

  // Avançar o relógio além de todo o ciclo não pode disparar nenhum callback antigo
  clock.advanceVirtualMs(5000);
  assert.equal(sipAudioCount, 0);
  assert.equal(returnAudioCount, 0);
  assert.equal(liveWorld.tableObjects.xicara.fill, fillBeforeOffer);
  assert.equal(liveWorld.servedBodeCount, 0);
});

test('§10.9 Execução explícita da fase returning da xícara antes da conclusão', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2, x: 510, y: 405 },
    },
    currentDrink: null,
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.5).world;

  const started = startBodeCoffeeService(world);
  assert.equal(started.world.bodeCoffeeService?.phase, 'delivering');

  const drinking = consumeBodeCoffeeSip(started.world).world;
  assert.equal(drinking.bodeCoffeeService?.phase, 'drinking');

  const returning = beginBodeCoffeeReturn(drinking).world;
  assert.equal(returning.bodeCoffeeService?.active, true);
  assert.equal(returning.bodeCoffeeService?.phase, 'returning');
  assert.equal(returning.tableObjects.xicara.x, 510);
  assert.equal(returning.tableObjects.xicara.y, 405);
  assert.ok(returning.bodeCoffeeService!.reaction.length > 0);

  const completed = completeBodeCoffeeService(returning).world;
  assert.equal(completed.bodeCoffeeService, null);
  assert.equal(completed.tableObjects.xicara.x, 510);
  assert.equal(completed.tableObjects.xicara.y, 405);
  assert.equal(completed.servedBodeCount, 1);
});

test('§10.10 Bloqueio de alterações materiais durante serviço ativo do Bode', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.4).world;

  const activeWorld = startBodeCoffeeService(world).world;
  assert.equal(activeWorld.bodeCoffeeService?.active, true);

  const fillBefore = activeWorld.tableObjects.xicara.fill;
  const buleBefore = activeWorld.tableObjects.bule.fill;
  const sugarBefore = activeWorld.tableObjects.xicara.sugarScoops;
  const stirredBefore = activeWorld.tableObjects.xicara.stirred;

  // Despejo na oficina bloqueado
  const blockedPour = pourKettleIntoWorkshopCup(activeWorld, 0.25);
  assert.equal(blockedPour.transferred, 0);
  assert.equal(blockedPour.world.tableObjects.xicara.fill, fillBefore);
  assert.equal(blockedPour.world.tableObjects.bule.fill, buleBefore);

  // Açúcar bloqueado
  const blockedSugar = addSugarOnWorkshopTable(activeWorld);
  assert.equal(blockedSugar.world.tableObjects.xicara.sugarScoops, sugarBefore);

  // Mexer bloqueado
  const blockedStir = stirCupOnWorkshopTable(activeWorld);
  assert.equal(blockedStir.world.tableObjects.xicara.stirred, stirredBefore);

  // Conservar receita bloqueado
  const blockedConserve = conserveTabletopCoffeeRecipe(activeWorld, 'Bloqueado');
  assert.equal(blockedConserve.ok, false);

  // Bule livre bloqueado durante serviço ativo
  const blockedTilt = tiltKettleForPour(activeWorld, true);
  assert.notEqual(blockedTilt.world.kettleService?.phase, 'pouring');
  const blockedFreeStep = stepFreeKettlePour(activeWorld, 0.3);
  assert.equal(blockedFreeStep.transferred, 0);
  assert.equal(blockedFreeStep.world.tableObjects.xicara.fill, fillBefore);
  assert.equal(blockedFreeStep.world.tableObjects.bule.fill, buleBefore);
});

test('§10.11 Reorganização espacial de um objeto dentro da própria gaveta', () => {
  let world = createInitialWorldState();
  world = savePersonalJar003(world, 'Silêncio de vidro', 'gaveta', 'Na gaveta');
  world = relocatePersistentObject(world, 'vestigio_frasco_003', 'gaveta', { x: 0.22, y: 0.35 });

  let jar = buildPersistentMaterialCatalog(world).find((o) => o.id === 'vestigio_frasco_003');
  assert.ok(jar);
  assert.equal(jar.location, 'gaveta');
  assert.ok(Math.abs(jar.spatialPos.x - 0.22) < 1e-3);
  assert.ok(Math.abs(jar.spatialPos.y - 0.35) < 1e-3);

  // Reorganizar dentro da PRÓPRIA gaveta para novas coordenadas
  world = relocatePersistentObject(world, 'vestigio_frasco_003', 'gaveta', { x: 0.78, y: 0.68 });
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(world)));
  jar = buildPersistentMaterialCatalog(hydrated).find((o) => o.id === 'vestigio_frasco_003');
  assert.ok(jar);
  assert.equal(jar.location, 'gaveta');
  assert.ok(Math.abs(jar.spatialPos.x - 0.78) < 1e-3);
  assert.ok(Math.abs(jar.spatialPos.y - 0.68) < 1e-3);
});

test('§10.12 Conservação de mais de 18 receitas sem truncamento nem perda de registros antigos', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 1, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.5).world;

  for (let i = 1; i <= 22; i += 1) {
    const res = conserveTabletopCoffeeRecipe(world, `Receita ${String(i).padStart(2, '0')}`, `Nota ${i}`);
    assert.equal(res.ok, true);
    world = res.world;
  }

  assert.equal(world.savedDrinks.length, 22);
  assert.ok(world.savedDrinks.some((d) => d.name === 'Receita 01'), 'Receita mais antiga deve permanecer conservada');
  assert.ok(world.savedDrinks.some((d) => d.name === 'Receita 22'), 'Receita mais recente deve permanecer conservada');
});

// ============================================================================
// Correções de integração da oficina e continuidade material (§1 – §9)
// ============================================================================

test('§11.1 Comando real de interface para derramamento: oficina manual vs serviço coado e preservação de pourMode ao fechar painel', () => {
  // 1. Preparação manual na oficina sem pó -> bloqueada pelo comando real da interface
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'raiz_funda').world;
  world = selectWorkshopVesselOnTable(world, 'vidro_espesso').world;
  world = setWorkshopAromaOnTable(world, 'laranja_queimada', true).world;
  world = pickUpKettle(world).world;
  world = moveHeldKettle(
    world,
    world.tableObjects.xicara.x + 15,
    world.tableObjects.xicara.y - 10
  ).world;

  const tiltedWorkshop = executeKettleTiltCommand(world, true, { workshopBrewMode: true });
  assert.equal(tiltedWorkshop.pouring, true);
  assert.equal(tiltedWorkshop.world.kettleService?.pourMode, 'workshop_brew');

  // Passo subsequente sem override (simulando painel fechado no meio do despejo) preserva pourMode='workshop_brew'
  const blockedNoPowder = executeKettlePourStepCommand(tiltedWorkshop.world, 0.2);
  assert.equal(blockedNoPowder.transferred, 0);
  assert.equal(blockedNoPowder.stoppedReason, 'insufficient_grounds');
  assert.equal(blockedNoPowder.world.tableObjects.bule.fill, 0.9);
  assert.equal(blockedNoPowder.world.currentDrink, null);

  // 2. Com 8 g moídos: inclinar em modo oficina e continuar passo SEM passar workshopBrewMode (painel fechado)
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = executeKettleTiltCommand(world, true, { workshopBrewMode: true }).world;
  const step1 = executeKettlePourStepCommand(world, 0.12);
  assert.ok(step1.transferred > 0);
  assert.equal(step1.world.kettleService?.pourMode, 'workshop_brew');
  assert.equal(step1.world.coffeeWorkshopTable?.groundCoffeeGrams, 0);
  assert.equal(step1.world.currentDrink?.grain, 'raiz_funda');
  assert.equal(step1.world.currentDrink?.vessel, 'vidro_espesso');
  assert.equal(step1.world.currentDrink?.aroma, 'laranja_queimada');
  assert.equal(step1.world.currentDrink?.origin, 'workshop');

  // Continuação do despejo após fechar o painel continua sem exigir novos 8 g
  const step2 = executeKettlePourStepCommand(step1.world, 0.12);
  assert.ok(step2.transferred > 0);
  assert.equal(step2.world.currentDrink?.grain, 'raiz_funda');

  // 3. Serviço normal de café já coado (workshopBrewMode: false) NÃO exige moagem
  let serveWorld = createWorkshopReadyWorld();
  serveWorld = {
    ...serveWorld,
    tableObjects: {
      ...serveWorld.tableObjects,
      bule: {
        ...serveWorld.tableObjects.bule,
        fill: 0.85,
        heat: 0.85,
        kettleContent: { kind: 'narrative_bode' },
      },
      xicara: { ...serveWorld.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  serveWorld = pickUpKettle(serveWorld).world;
  serveWorld = moveHeldKettle(
    serveWorld,
    serveWorld.tableObjects.xicara.x + 15,
    serveWorld.tableObjects.xicara.y - 10
  ).world;
  const tiltedServe = executeKettleTiltCommand(serveWorld, true, { workshopBrewMode: false });
  assert.equal(tiltedServe.world.kettleService?.pourMode, 'serve_brewed');
  const served = executeKettlePourStepCommand(tiltedServe.world, 0.2);
  assert.ok(served.transferred > 0);
  assert.equal(served.stoppedReason, 'none');
});

test('§11.2 Preparo progressivo com 20 despejos de 0,01 usando exatamente 8 g equivale a um único despejo de 0,20', () => {
  const makeBase = () => {
    let w = createWorkshopReadyWorld();
    w = {
      ...w,
      tableObjects: {
        ...w.tableObjects,
        bule: { ...w.tableObjects.bule, fill: 0.8, heat: 0.88 },
        xicara: { ...w.tableObjects.xicara, fill: 0, heat: 0.2 },
      },
      currentDrink: null,
    };
    w = selectWorkshopGrainOnTable(w, 'meia_noite').world;
    w = crankGrinderOnTable(w, 'turn').world;
    w = crankGrinderOnTable(w, 'turn').world;
    assert.equal(w.coffeeWorkshopTable?.groundCoffeeGrams, 8);
    return w;
  };

  // 20 despejos minúsculos de 0.01
  let progressive = makeBase();
  for (let i = 0; i < 20; i += 1) {
    const res = pourKettleIntoWorkshopCup(progressive, 0.01);
    assert.equal(res.stoppedReason, 'none', `Transferência #${i + 1} não pode ser bloqueada`);
    assert.ok(Math.abs(res.transferred - 0.01) < 1e-6);
    progressive = res.world;
  }

  // Comparação com um único despejo de 0.20
  const single = pourKettleIntoWorkshopCup(makeBase(), 0.2).world;

  assert.ok(Math.abs(progressive.tableObjects.xicara.fill - 0.2) < 1e-5);
  assert.ok(Math.abs(progressive.tableObjects.xicara.fill - single.tableObjects.xicara.fill) < 1e-5);
  assert.ok(Math.abs(progressive.tableObjects.bule.fill - single.tableObjects.bule.fill) < 1e-5);
  assert.equal(progressive.coffeeWorkshopTable?.groundCoffeeGrams, 0);
  assert.equal(single.coffeeWorkshopTable?.groundCoffeeGrams, 0);
  assert.equal(progressive.coffeeWorkshopTable?.activeBrew?.doseConsumed, true);
  assert.equal(progressive.currentDrink?.grain, 'meia_noite');

  // Mesmo comportamento via stepFreeKettlePour em 20 passos minúsculos (dt = 0.0294 -> ~0.01 por passo)
  let freeProg = makeBase();
  freeProg = pickUpKettle(freeProg).world;
  freeProg = moveHeldKettle(
    freeProg,
    freeProg.tableObjects.xicara.x + 12,
    freeProg.tableObjects.xicara.y - 8
  ).world;
  freeProg = executeKettleTiltCommand(freeProg, true, { workshopBrewMode: true }).world;
  for (let i = 0; i < 20; i += 1) {
    const step = executeKettlePourStepCommand(freeProg, 0.0294);
    assert.equal(step.stoppedReason, 'none');
    assert.ok(step.transferred > 0);
    freeProg = step.world;
  }
  assert.equal(freeProg.coffeeWorkshopTable?.groundCoffeeGrams, 0);
  assert.ok(freeProg.tableObjects.xicara.fill >= 0.19);
});

test('§11.3 Lote moído preserva grão e moagem originais mesmo ao mudar seletores; esvaziar permite novo lote', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.95, heat: 0.9 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };

  // Moer 8 g de meia_noite em moagem fina (78)
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = adjustGrinderFinenessOnTable(world, 78).world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  assert.deepEqual(world.coffeeWorkshopTable?.groundBatch, {
    grain: 'meia_noite',
    grindFineness: 78,
    grams: 8,
  });

  // Alterar seletor de grão e regulagem para orvalho_vidro / 32 NÃO altera retroativamente o lote já moído
  world = selectWorkshopGrainOnTable(world, 'orvalho_vidro').world;
  world = adjustGrinderFinenessOnTable(world, 32).world;
  assert.deepEqual(world.coffeeWorkshopTable?.groundBatch, {
    grain: 'meia_noite',
    grindFineness: 78,
    grams: 8,
  });

  // Tentar moer sem esvaziar o funil bloqueia mistura silenciosa
  const blockedMix = crankGrinderOnTable(world, 'turn');
  assert.equal(blockedMix.blockedReason, 'batch_mismatch');
  assert.equal(blockedMix.groundCoffeeGrams, 8);

  // Opção A: preparar usando o lote existente produz bebida com o grão e moagem realmente moídos (meia_noite / 78)
  const brewedExisting = pourKettleIntoWorkshopCup(world, 0.35);
  assert.ok(brewedExisting.transferred > 0);
  assert.equal(brewedExisting.world.currentDrink?.grain, 'meia_noite');
  assert.equal(brewedExisting.world.currentDrink?.grindFineness, 78);
  assert.equal(brewedExisting.world.coffeeWorkshopTable?.groundBatch, null);

  // Opção B: esvaziar conscientemente o funil libera moer o novo grão (orvalho_vidro / 32)
  const cleared = clearGroundCoffeeBatchOnTable(world);
  assert.equal(cleared.clearedGrams, 8);
  assert.equal(cleared.world.coffeeWorkshopTable?.groundBatch, null);
  assert.equal(cleared.world.coffeeWorkshopTable?.groundCoffeeGrams, 0);

  let freshWorld = cleared.world;
  freshWorld = crankGrinderOnTable(freshWorld, 'turn').world;
  freshWorld = crankGrinderOnTable(freshWorld, 'turn').world;
  assert.deepEqual(freshWorld.coffeeWorkshopTable?.groundBatch, {
    grain: 'orvalho_vidro',
    grindFineness: 32,
    grams: 8,
  });
  const brewedFresh = pourKettleIntoWorkshopCup(freshWorld, 0.35);
  assert.equal(brewedFresh.world.currentDrink?.grain, 'orvalho_vidro');
  assert.equal(brewedFresh.world.currentDrink?.grindFineness, 32);
});

test('§11.4 Recusar conservação sem identidade autoral e oferecer café narrativo ao Bode com reação neutra', () => {
  let world = createWorkshopReadyWorld();
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      xicara: { ...world.tableObjects.xicara, fill: 0.72, heat: 0.84, sugarScoops: 0, stirred: true },
    },
    currentDrink: null,
  };
  // Configurar seletores da oficina para meia_noite + cardamomo (NÃO preparados na xícara!)
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = setWorkshopAromaOnTable(world, 'cardamomo', true).world;
  world = selectWorkshopVesselOnTable(world, 'barro_escuro').world;

  // Conservação DEVE ser recusada sem inventar identidade a partir da oficina
  const refused = conserveTabletopCoffeeRecipe(world, 'Café do Bode', 'Não preparado');
  assert.equal(refused.ok, false);
  assert.equal(refused.drink, null);
  assert.equal(refused.world.savedDrinks.length, world.savedDrinks.length);

  // Oferecer café narrativo ao Bode funciona com reação neutra sem herdar meia_noite nem cardamomo
  const offered = startBodeCoffeeService(world);
  assert.equal(offered.accepted, true);
  assert.equal(offered.drinkUsed?.origin, 'narrative_bode');
  assert.doesNotMatch(offered.reaction, /torra escura|meia-noite|cardamomo/i);
  assert.match(offered.reaction, /O Bode/i);
});

test('§11.5 Proteção das manifestações narrativas (001 pré-serviço, 007 tampa preta/limiar, 009 pré-despejo, 010 porta atrás da cadeira)', () => {
  // 001 antes do serviço inicial
  const w001 = createInitialWorldState();
  assert.equal(w001.encounter001.coffeeServedInEncounter, false);
  assert.equal(getCoffeeWorkshopAvailability(w001).allowed, false);
  assert.equal(pourKettleIntoWorkshopCup(w001, 0.3).stoppedReason, 'narrative_protected');
  assert.equal(addSugarOnWorkshopTable(w001).world.tableObjects.xicara.sugarScoops, w001.tableObjects.xicara.sugarScoops);
  const stir001 = stirCupOnWorkshopTable(w001);
  assert.equal(stir001.world, w001);

  // 007 com tampa preta sobre a xícara -> bloqueado em abrir, despejar, adoçar e mexer
  let w007 = createWorkshopReadyWorld();
  w007 = {
    ...w007,
    dramaturgia: { ...w007.dramaturgia, activeEpisodeId: '007' },
    encounter007: {
      ...w007.encounter007,
      blackLidOnCup: true,
      spatialZone: 'table',
    },
    tableObjects: {
      ...w007.tableObjects,
      bule: { ...w007.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...w007.tableObjects.xicara, fill: 0, heat: 0.2, sugarScoops: 0, stirred: false },
    },
    currentDrink: null,
  };
  w007 = crankGrinderOnTable(w007, 'turn').world;
  w007 = crankGrinderOnTable(w007, 'turn').world;

  assert.equal(getCoffeeWorkshopAvailability(w007).allowed, false);
  assert.equal(getCoffeeWorkshopAvailability(w007).code, '007_black_lid');
  const pour007 = pourKettleIntoWorkshopCup(w007, 0.3);
  assert.equal(pour007.transferred, 0);
  assert.equal(pour007.stoppedReason, 'narrative_protected');
  assert.equal(addSugarOnWorkshopTable(w007).world.tableObjects.xicara.sugarScoops, 0);
  assert.equal(stirCupOnWorkshopTable(w007).world.tableObjects.xicara.stirred, false);

  // Retirando a tampa preta na mesa -> oficina volta a funcionar normalmente
  const w007Open: WorldState = {
    ...w007,
    encounter007: { ...w007.encounter007, blackLidOnCup: false },
  };
  assert.equal(getCoffeeWorkshopAvailability(w007Open).allowed, true);
  assert.ok(pourKettleIntoWorkshopCup(w007Open, 0.3).transferred > 0);

  // 007 no limiar do porão -> bloqueado
  const w007Cellar: WorldState = {
    ...w007Open,
    encounter007: { ...w007Open.encounter007, spatialZone: 'cellar_threshold' },
  };
  assert.equal(getCoffeeWorkshopAvailability(w007Cellar).allowed, false);

  // 009 antes do despejo silencioso -> bloqueado
  const w009: WorldState = {
    ...w007Open,
    dramaturgia: { ...w007Open.dramaturgia, activeEpisodeId: '009' },
    encounter009: { ...w007Open.encounter009, silentPourOccurred: false },
  };
  assert.equal(getCoffeeWorkshopAvailability(w009).allowed, false);
  assert.equal(pourKettleIntoWorkshopCup(w009, 0.3).stoppedReason, 'narrative_protected');

  // 010 atrás da porta da cadeira -> bloqueado
  const w010: WorldState = {
    ...w007Open,
    dramaturgia: { ...w007Open.dramaturgia, activeEpisodeId: '010' },
    encounter010: { ...w007Open.encounter010, spatialZone: 'behind_chair_door' },
  };
  assert.equal(getCoffeeWorkshopAvailability(w010).allowed, false);
  assert.equal(pourKettleIntoWorkshopCup(w010, 0.3).stoppedReason, 'narrative_protected');
});

test('§11.6 Entrar e sair do sandbox durante serviço ativo do Bode restaura xícara e impede serviço órfão no backup', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let liveWorld = createWorkshopReadyWorld();
  liveWorld = {
    ...liveWorld,
    tableObjects: {
      ...liveWorld.tableObjects,
      bule: { ...liveWorld.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...liveWorld.tableObjects.xicara, fill: 0, heat: 0.2, x: 530, y: 412 },
    },
    currentDrink: null,
  };
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = pourKettleIntoWorkshopCup(liveWorld, 0.55).world;
  const fillBeforeOffer = liveWorld.tableObjects.xicara.fill;

  const coordinator = createBodeCoffeeServiceCoordinator(clock, {
    getWorld: () => liveWorld,
    setWorld: (u) => {
      liveWorld = typeof u === 'function' ? u(liveWorld) : u;
    },
  });

  assert.equal(coordinator.start().accepted, true);
  assert.equal(liveWorld.bodeCoffeeService?.active, true);
  assert.notEqual(liveWorld.tableObjects.xicara.x, 530);

  // Entrar no sandbox antes do gole: cancela e normaliza ANTES de capturar o backup da campanha
  clock.advanceVirtualMs(400);
  const cleanBeforeBackup = coordinator.cancelAndNormalizeWorld(liveWorld, true);
  const session = createIsolatedRevisitSession(cleanBeforeBackup, '002');
  liveWorld = session.revisitWorld;

  assert.equal(session.campaignBackup.bodeCoffeeService, null);
  assert.equal(session.campaignBackup.tableObjects.xicara.x, 530);
  assert.equal(session.campaignBackup.tableObjects.xicara.y, 412);
  assert.equal(session.campaignBackup.tableObjects.xicara.fill, fillBeforeOffer);

  // Avançar o relógio durante o sandbox não dispara nenhum callback antigo
  clock.advanceVirtualMs(5000);
  // Sair do sandbox devolve a campanha com xícara livre na posição original e sem serviço preso
  const restored = exitIsolatedRevisitSession(session.campaignBackup, liveWorld);
  assert.equal(restored.bodeCoffeeService, null);
  assert.equal(restored.tableObjects.xicara.x, 530);
  assert.equal(restored.tableObjects.xicara.y, 412);
  assert.equal(restored.tableObjects.xicara.fill, fillBeforeOffer);
});

test('§11.7 Partir durante serviço ativo seguido de permanecer na cafeteria deixa a xícara livre e restaurada', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let liveWorld = createWorkshopReadyWorld();
  liveWorld = {
    ...liveWorld,
    hasMetBode: true,
    encounter001: {
      ...liveWorld.encounter001,
      stepId: 'mov8_silencio_livre',
      coffeeServedInEncounter: true,
      steamStaircaseActive: true,
      doorDiscovered: true,
      conversationFinished: true,
    },
    dramaturgia: {
      ...liveWorld.dramaturgia,
      completedEpisodes: ['001'],
      sceneRuntime: {
        ...liveWorld.dramaturgia.sceneRuntime,
        episodeOutcomes: { '001': 'realized' },
        scene001FirstCoffeeServed: true,
        scene001SteamStairsObserved: true,
        cellarDoorDiscovered: true,
      },
    },
    tableObjects: {
      ...liveWorld.tableObjects,
      bule: { ...liveWorld.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...liveWorld.tableObjects.xicara, fill: 0, heat: 0.2, x: 512, y: 422 },
    },
    currentDrink: null,
  };
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = pourKettleIntoWorkshopCup(liveWorld, 0.6).world;
  const fillBeforeOffer = liveWorld.tableObjects.xicara.fill;

  const coordinator = createBodeCoffeeServiceCoordinator(clock, {
    getWorld: () => liveWorld,
    setWorld: (u) => {
      liveWorld = typeof u === 'function' ? u(liveWorld) : u;
    },
  });

  assert.equal(coordinator.start().accepted, true);
  assert.equal(liveWorld.bodeCoffeeService?.active, true);

  // Partir antes do gole -> normaliza e entra na despedida
  clock.advanceVirtualMs(500);
  liveWorld = departCurrentVisit(coordinator.cancelAndNormalizeWorld(liveWorld, true));
  assert.equal(liveWorld.visit.phase, 'departed');
  assert.equal(liveWorld.bodeCoffeeService, null);

  // Jogador decide permanecer na cafeteria -> xícara imediatamente livre na posição original
  liveWorld = returnToSameVisitFromFarewell(liveWorld);
  assert.equal(liveWorld.visit.phase, 'lingering');
  assert.equal(liveWorld.bodeCoffeeService, null);
  assert.equal(liveWorld.tableObjects.xicara.x, 512);
  assert.equal(liveWorld.tableObjects.xicara.y, 422);
  assert.equal(liveWorld.tableObjects.xicara.fill, fillBeforeOffer);

  // Avançar o relógio não executa o gole cancelado nem trava a xícara
  clock.advanceVirtualMs(5000);
  assert.equal(liveWorld.bodeCoffeeService, null);
  assert.equal(liveWorld.tableObjects.xicara.fill, fillBeforeOffer);
});

test('§11.8 Falha ao salvar durante serviço ativo ao sair mantém serviço vivo com temporizadores até concluir', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let liveWorld = createWorkshopReadyWorld();
  liveWorld = {
    ...liveWorld,
    tableObjects: {
      ...liveWorld.tableObjects,
      bule: { ...liveWorld.tableObjects.bule, fill: 0.9, heat: 0.9 },
      xicara: { ...liveWorld.tableObjects.xicara, fill: 0, heat: 0.2, x: 518, y: 408 },
    },
    currentDrink: null,
  };
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = crankGrinderOnTable(liveWorld, 'turn').world;
  liveWorld = pourKettleIntoWorkshopCup(liveWorld, 0.5).world;

  const coordinator = createBodeCoffeeServiceCoordinator(clock, {
    getWorld: () => liveWorld,
    setWorld: (u) => {
      liveWorld = typeof u === 'function' ? u(liveWorld) : u;
    },
  });

  assert.equal(coordinator.start().accepted, true);
  assert.equal(liveWorld.bodeCoffeeService?.phase, 'delivering');
  assert.equal(coordinator.hasPendingTimers(), true);

  // Simular falha de salvamento ao tentar voltar ao menu principal com "Salvar e sair"
  const faultyStorage = new FaultyMemoryStorage();
  faultyStorage.failOnKey = SAVE_SLOTS_INDEX_KEY;
  const snapshotToSave = coordinator.prepareCleanSnapshotForSave(liveWorld);
  assert.equal(snapshotToSave.bodeCoffeeService, null);
  assert.equal(snapshotToSave.tableObjects.xicara.x, 518);

  const saveAttempt = saveWorldToSlot('slot_1', snapshotToSave, { storage: faultyStorage });
  assert.equal(saveAttempt.ok, false);
  // Como o salvamento falhou, a saída é abortada SEM cancelar os temporizadores ativos!
  assert.equal(liveWorld.bodeCoffeeService?.active, true);
  assert.equal(coordinator.hasPendingTimers(), true);

  // O serviço ao vivo continua e conclui normalmente sem travar a xícara
  clock.advanceVirtualMs(BODE_COFFEE_SERVICE_TIMING.drinkAtMs);
  assert.equal(liveWorld.bodeCoffeeService?.phase, 'drinking');
  clock.advanceVirtualMs(
    BODE_COFFEE_SERVICE_TIMING.returnStartAtMs - BODE_COFFEE_SERVICE_TIMING.drinkAtMs
  );
  assert.equal(liveWorld.bodeCoffeeService?.phase, 'returning');
  clock.advanceVirtualMs(
    BODE_COFFEE_SERVICE_TIMING.completeAtMs - BODE_COFFEE_SERVICE_TIMING.returnStartAtMs
  );
  assert.equal(liveWorld.bodeCoffeeService, null);
  assert.equal(liveWorld.tableObjects.xicara.x, 518);
  assert.equal(liveWorld.tableObjects.xicara.y, 408);
});

test('§11.9 Contato 2D da colher: movimentos acima/abaixo no mesmo X geram zero coleta, depósito e mistura; dentro das aberturas funcionam', () => {
  const sugarGraphicRect = { left: 20, top: 34, width: 64, height: 56 };
  const cupGraphicRect = { left: 230, top: 34, width: 64, height: 56 };

  const sugarOpening = getSugarBowlOpeningRect(sugarGraphicRect);
  const cupOpening = getCupRimOpeningRect(cupGraphicRect);

  const sugarCenterX = sugarOpening.left + sugarOpening.width / 2;
  const sugarCenterY = sugarOpening.top + sugarOpening.height / 2;
  const cupCenterX = cupOpening.left + cupOpening.width / 2;
  const cupCenterY = cupOpening.top + cupOpening.height / 2;

  // Helper: encontra o centro da colher cuja ponta real cai exatamente em (targetX, targetY)
  const spoonCenterForTip = (targetX: number, targetY: number) => {
    const offset = getSpoonTipPoint({
      spoonCenter: { x: 0, y: 0 },
      spoonWidthPx: 80,
      spoonHeightPx: 40,
      rotationDeg: -22,
      scale: 1.08,
    });
    return { x: targetX - offset.x, y: targetY - offset.y };
  };

  // Mesmo X do açucareiro, mas ACIMA e ABAIXO da abertura real -> 'none'
  for (const badY of [sugarOpening.top - 12, sugarOpening.top + sugarOpening.height + 14]) {
    const tip = getSpoonTipPoint({
      spoonCenter: spoonCenterForTip(sugarCenterX, badY),
      spoonWidthPx: 80,
      spoonHeightPx: 40,
      rotationDeg: -22,
      scale: 1.08,
    });
    assert.equal(
      resolveSpoonUtensilContact({
        spoonTip: tip,
        sugarBowlGraphicRect: sugarGraphicRect,
        cupGraphicRect,
      }),
      'none'
    );
  }

  // Mesmo X da xícara, mas ACIMA e ABAIXO da abertura real -> 'none'
  for (const badY of [cupOpening.top - 12, cupOpening.top + cupOpening.height + 14]) {
    const tip = getSpoonTipPoint({
      spoonCenter: spoonCenterForTip(cupCenterX, badY),
      spoonWidthPx: 80,
      spoonHeightPx: 40,
      rotationDeg: -22,
      scale: 1.08,
    });
    assert.equal(
      resolveSpoonUtensilContact({
        spoonTip: tip,
        sugarBowlGraphicRect: sugarGraphicRect,
        cupGraphicRect,
      }),
      'none'
    );
  }

  // Ponta real DENTRO da abertura do açucareiro -> 'sugar_bowl'
  const insideSugarTip = getSpoonTipPoint({
    spoonCenter: spoonCenterForTip(sugarCenterX, sugarCenterY),
    spoonWidthPx: 80,
    spoonHeightPx: 40,
    rotationDeg: -22,
    scale: 1.08,
  });
  assert.equal(
    resolveSpoonUtensilContact({
      spoonTip: insideSugarTip,
      sugarBowlGraphicRect: sugarGraphicRect,
      cupGraphicRect,
    }),
    'sugar_bowl'
  );

  // Ponta real DENTRO da abertura da xícara -> 'cup'
  const insideCupTip = getSpoonTipPoint({
    spoonCenter: spoonCenterForTip(cupCenterX, cupCenterY),
    spoonWidthPx: 80,
    spoonHeightPx: 40,
    rotationDeg: -22,
    scale: 1.08,
  });
  assert.equal(
    resolveSpoonUtensilContact({
      spoonTip: insideCupTip,
      sugarBowlGraphicRect: sugarGraphicRect,
      cupGraphicRect,
    }),
    'cup'
  );
});

test('§7: Legacy groundCoffeeGrams migration preserves real batch without phantom 12g fallback', () => {
  const base = createInitialWorldState();

  // Case 1: Legacy save with groundCoffeeGrams = 8 and no groundBatch key
  const legacyWithGrams = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  legacyWithGrams.coffeeWorkshopTable = {
    grain: 'raiz_funda',
    grindFineness: 70,
    groundCoffeeGrams: 8,
    aroma: 'cardamomo',
    vessel: 'barro_fosco',
  };
  const hydratedWithGrams = hydrateWorldState(legacyWithGrams);
  const wsWithGrams = getTabletopWorkshopState(hydratedWithGrams);
  assert.equal(wsWithGrams.groundCoffeeGrams, 8);
  assert.deepEqual(wsWithGrams.groundBatch, {
    grain: 'raiz_funda',
    grindFineness: 70,
    grams: 8,
  });

  // Case 2: Save with explicit groundBatch: null stays empty (0g)
  const withExplicitNull = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  withExplicitNull.coffeeWorkshopTable = {
    grain: 'meia_noite',
    grindFineness: 55,
    groundCoffeeGrams: 12,
    groundBatch: null,
  };
  const hydratedNull = hydrateWorldState(withExplicitNull);
  const wsNull = getTabletopWorkshopState(hydratedNull);
  assert.equal(wsNull.groundBatch, null);
  assert.equal(wsNull.groundCoffeeGrams, 0);

  // Case 3: Legacy save with NEITHER groundBatch NOR groundCoffeeGrams stays 0g (no phantom 12g!)
  const missingBoth = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  missingBoth.coffeeWorkshopTable = {
    grain: 'meia_noite',
    grindFineness: 55,
  };
  const hydratedEmpty = hydrateWorldState(missingBoth);
  const wsEmpty = getTabletopWorkshopState(hydratedEmpty);
  assert.equal(wsEmpty.groundBatch, null);
  assert.equal(wsEmpty.groundCoffeeGrams, 0);
});

function createSeatedEncounter001WithCoffee(): WorldState {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  // Advance past mov2_limiar so protagonist sits at the table before requesting coffee
  for (let i = 0; i < 4 && (w.encounter001.stepId === 'mov1_rua' || w.encounter001.stepId === 'mov2_limiar'); i++) {
    const step = getEncounter001Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  return requestOrRefillCoffeeInEncounter001(w).world;
}

test('§8: Beverage provenance distinguishes narrative Bode coffee from authorial coffee and migrates legacy savedDrinks', () => {
  // Narrative coffee served in Encounter 001 is explicitly 'narrative_bode'
  const served = createSeatedEncounter001WithCoffee();
  assert.equal(served.currentDrink?.origin, 'narrative_bode');
  assert.equal(hasAuthorialDrinkIdentity(served.currentDrink), false);

  // Attempting to conserve Bode's narrative coffee MUST fail
  const conserveBodeAttempt = conserveTabletopCoffeeRecipe(served, 'Tentativa sobre café do Bode');
  assert.equal(conserveBodeAttempt.ok, false);
  assert.equal(conserveBodeAttempt.drink, null);

  // A bare createCoffeeDrink without explicit origin has origin === undefined and is NOT accepted as authorial
  const bareDrink = createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cardamomo',
    method: 'bule_cobre',
    customName: 'Sem origem',
  });
  assert.equal(bareDrink.origin, undefined);
  assert.equal(hasAuthorialDrinkIdentity(bareDrink), false);

  // Legacy savedDrinks without origin migrate contextually on hydrateWorldState
  const legacySave = JSON.parse(JSON.stringify(served)) as WorldState;
  legacySave.savedDrinks = [bareDrink];
  const hydrated = hydrateWorldState(legacySave);
  assert.equal(hydrated.savedDrinks.length, 1);
  assert.equal(hasAuthorialDrinkIdentity(hydrated.savedDrinks[0]), true);
  assert.ok(
    hydrated.savedDrinks[0].origin === 'workshop' || hydrated.savedDrinks[0].origin === 'bancada'
  );
});

test('§9: Emptying cup clears currentDrink & activeBrew across all sip paths, workshop pour requires empty cup to begin, and kettle content governs served identity', () => {
  // 1) Encounter 001 sip to empty clears currentDrink
  let w001 = createSeatedEncounter001WithCoffee();
  assert.ok(w001.currentDrink);
  for (let i = 0; i < 10 && w001.tableObjects.xicara.fill > 0.001; i++) {
    w001 = sipCupInEncounter001(w001).world;
  }
  assert.equal(w001.tableObjects.xicara.fill, 0);
  assert.equal(w001.currentDrink, null);
  assert.equal(w001.coffeeWorkshopTable?.activeBrew ?? null, null);

  // 2) Active Morning (002) sip to empty clears currentDrink
  let w002: WorldState = {
    ...createInitialWorldState(),
    dramaturgia: {
      ...createInitialWorldState().dramaturgia,
      activeEpisodeId: '002',
    },
    currentDrink: createCoffeeDrink({
      grain: 'meia_noite',
      aroma: 'cardamomo',
      method: 'bule_cobre',
      customName: 'Café da Manhã 002',
      origin: 'narrative_bode',
    }),
    tableObjects: {
      ...createInitialWorldState().tableObjects,
      xicara: { ...createInitialWorldState().tableObjects.xicara, fill: 0.4, heat: 0.8 },
    },
  };
  for (let i = 0; i < 10 && w002.tableObjects.xicara.fill > 0.001; i++) {
    w002 = sipCoffeeInActiveMorning(w002).world;
  }
  assert.equal(w002.tableObjects.xicara.fill, 0);
  assert.equal(w002.currentDrink, null);

  // 3) Portal 1 Morning (005) sip to empty clears currentDrink
  let w005: WorldState = {
    ...createInitialWorldState(),
    dramaturgia: {
      ...createInitialWorldState().dramaturgia,
      activeEpisodeId: '005',
    },
    currentDrink: createCoffeeDrink({
      grain: 'raiz_funda',
      aroma: 'cedro_fumaca',
      method: 'bule_cobre',
      customName: 'Café da Manhã 005',
      origin: 'narrative_bode',
    }),
    tableObjects: {
      ...createInitialWorldState().tableObjects,
      xicara: { ...createInitialWorldState().tableObjects.xicara, fill: 0.4, heat: 0.8 },
    },
  };
  for (let i = 0; i < 10 && w005.tableObjects.xicara.fill > 0.001; i++) {
    w005 = sipCoffeeInPortal1Morning(w005).world;
  }
  assert.equal(w005.tableObjects.xicara.fill, 0);
  assert.equal(w005.currentDrink, null);

  // 4) Workshop pour refuses starting a NEW infusion when cup is not empty (e.g. Bode narrative coffee present)
  let wBlocked = createWorkshopReadyWorld();
  wBlocked = {
    ...wBlocked,
    currentDrink: createCoffeeDrink({
      grain: 'raiz_funda',
      aroma: 'cardamomo',
      method: 'bule_cobre',
      customName: 'Café do Bode',
      origin: 'narrative_bode',
    }),
    tableObjects: {
      ...wBlocked.tableObjects,
      xicara: { ...wBlocked.tableObjects.xicara, fill: 0.45, heat: 0.8 },
      bule: {
        ...wBlocked.tableObjects.bule,
        fill: 0.9,
        heat: 0.9,
        kettleContent: { kind: 'water' },
      },
    },
  };
  wBlocked = selectWorkshopGrainOnTable(wBlocked, 'meia_noite').world;
  wBlocked = crankGrinderOnTable(wBlocked, 'turn').world;
  wBlocked = crankGrinderOnTable(wBlocked, 'turn').world;
  const groundsBeforeBlocked = getTabletopWorkshopState(wBlocked).groundCoffeeGrams ?? 0;
  assert.equal(groundsBeforeBlocked >= REQUIRED_BREW_DOSE_GRAMS, true);

  const blockedPour = pourKettleIntoWorkshopCup(wBlocked, 0.3);
  assert.equal(blockedPour.stoppedReason, 'cup_not_empty');
  assert.equal(blockedPour.transferred, 0);
  assert.equal(blockedPour.world.currentDrink?.origin, 'narrative_bode');
  assert.equal(getTabletopWorkshopState(blockedPour.world).groundCoffeeGrams, groundsBeforeBlocked);

  // Free kettle workshop mode ALSO refuses when cup is non-empty and not in activeBrew
  let freeBlockedWorld = pickUpKettle(wBlocked).world;
  freeBlockedWorld = moveHeldKettle(
    freeBlockedWorld,
    freeBlockedWorld.tableObjects.xicara.x + 20,
    freeBlockedWorld.tableObjects.xicara.y - 10
  ).world;
  const tiltBlocked = tiltKettleForPour(freeBlockedWorld, true, { workshopBrewMode: true });
  assert.notEqual(tiltBlocked.world.kettleService?.phase, 'pouring');
  // Even if kettleService.phase were forced to 'pouring', stepFreeKettlePour directly refuses with 'cup_not_empty'
  const forcedPourWorld: WorldState = {
    ...freeBlockedWorld,
    kettleService: {
      ...freeBlockedWorld.kettleService!,
      phase: 'pouring',
    },
  };
  const freeBlocked = stepFreeKettlePour(forcedPourWorld, 0.2, { workshopBrewMode: true });
  assert.equal(freeBlocked.stoppedReason, 'cup_not_empty');
  assert.equal(freeBlocked.transferred, 0);

  // 5) Once cup is emptied, starting workshop infusion succeeds and continuing activeBrew works
  const wBrew: WorldState = {
    ...wBlocked,
    currentDrink: null,
    tableObjects: {
      ...wBlocked.tableObjects,
      xicara: { ...wBlocked.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
  };
  const firstPour = pourKettleIntoWorkshopCup(wBrew, 0.35);
  assert.equal(firstPour.stoppedReason, 'none');
  assert.equal(firstPour.transferred > 0.3, true);
  assert.equal(firstPour.world.currentDrink?.origin, 'workshop');
  assert.equal(isWorkshopBrewActive(firstPour.world), true);

  // Continuing the active infusion in the same cup IS permitted
  const secondPour = pourKettleIntoWorkshopCup(firstPour.world, 0.25);
  assert.equal(secondPour.stoppedReason, 'none');
  assert.equal(secondPour.transferred > 0.2, true);

  // Bode drinking the cup down to 0 clears both currentDrink and activeBrew
  let wDrunk: WorldState = {
    ...secondPour.world,
    tableObjects: {
      ...secondPour.world.tableObjects,
      xicara: { ...secondPour.world.tableObjects.xicara, fill: 0.12 },
    },
  };
  const startedSip = startBodeCoffeeService(wDrunk);
  assert.equal(startedSip.accepted, true);
  wDrunk = completeBodeCoffeeService(consumeBodeCoffeeSip(startedSip.world).world).world;
  assert.equal(wDrunk.tableObjects.xicara.fill, 0);
  assert.equal(wDrunk.currentDrink, null);
  assert.equal(wDrunk.coffeeWorkshopTable?.activeBrew ?? null, null);

  // 6) Non-workshop kettle service into an empty cup follows bule.kettleContent accurately
  const waterKettleObjects = refillBule({
    ...wDrunk.tableObjects,
    xicara: { ...wDrunk.tableObjects.xicara, fill: 0, heat: 0.2 },
  });
  const waterKettleWorld: WorldState = {
    ...wDrunk,
    currentDrink: null,
    tableObjects: waterKettleObjects,
  };
  assert.equal(waterKettleWorld.tableObjects.bule.kettleContent?.kind, 'water');
  let heldWater = pickUpKettle(waterKettleWorld).world;
  heldWater = moveHeldKettle(
    heldWater,
    heldWater.tableObjects.xicara.x + 20,
    heldWater.tableObjects.xicara.y - 10
  ).world;
  heldWater = tiltKettleForPour(heldWater, true).world;
  const pouredWater = stepFreeKettlePour(heldWater, 0.3, { workshopBrewMode: false });
  assert.equal(pouredWater.transferred > 0.05, true);
  // Pouring plain water into an empty cup must NOT invent a coffee currentDrink
  assert.equal(pouredWater.world.currentDrink, null);

  // Pouring from a kettle containing narrative Bode coffee produces narrative_bode cup identity
  const bodeKettleWorld: WorldState = {
    ...waterKettleWorld,
    tableObjects: {
      ...waterKettleWorld.tableObjects,
      bule: {
        ...waterKettleWorld.tableObjects.bule,
        fill: 0.8,
        heat: 0.9,
        kettleContent: { kind: 'narrative_bode' },
      },
    },
  };
  let heldBodeKettle = pickUpKettle(bodeKettleWorld).world;
  heldBodeKettle = moveHeldKettle(
    heldBodeKettle,
    heldBodeKettle.tableObjects.xicara.x + 20,
    heldBodeKettle.tableObjects.xicara.y - 10
  ).world;
  heldBodeKettle = tiltKettleForPour(heldBodeKettle, true).world;
  const pouredBode = stepFreeKettlePour(heldBodeKettle, 0.3, { workshopBrewMode: false });
  assert.equal(pouredBode.world.currentDrink?.origin, 'narrative_bode');
});

test('§10: Conserved coffee recipes are never truncated at 10, and selecting a recipe for workshop never creates liquid', () => {
  let w = createWorkshopReadyWorld();
  w = {
    ...w,
    currentDrink: null,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, fill: 0, heat: 0.2 },
      bule: { ...w.tableObjects.bule, fill: 1, heat: 0.94, kettleContent: { kind: 'water' } },
    },
  };

  for (let idx = 1; idx <= 12; idx++) {
    let prep: WorldState = {
      ...w,
      currentDrink: null,
      coffeeWorkshopTable: {
        ...getTabletopWorkshopState(w),
        activeBrew: null,
        groundBatch: null,
        groundCoffeeGrams: 0,
      },
      tableObjects: {
        ...w.tableObjects,
        xicara: { ...w.tableObjects.xicara, fill: 0, heat: 0.2 },
        bule: { ...w.tableObjects.bule, fill: 1, heat: 0.94, kettleContent: { kind: 'water' } },
      },
    };
    prep = selectWorkshopGrainOnTable(prep, idx % 2 === 0 ? 'raiz_funda' : 'meia_noite').world;
    prep = crankGrinderOnTable(prep, 'turn').world;
    prep = crankGrinderOnTable(prep, 'turn').world;
    prep = pourKettleIntoWorkshopCup(prep, 0.6).world;
    const saved = conserveTabletopCoffeeRecipe(prep, `Receita Real ${idx}`, `Anotação ${idx}`);
    assert.equal(saved.ok, true, `Recipe ${idx} should conserve`);
    assert.ok(saved.drink, `Recipe ${idx} should return saved drink`);
    w = saved.world;
  }

  assert.equal(w.savedDrinks.length, 12);
  assert.ok(w.savedDrinks.some((d) => d.name === 'Receita Real 1'));
  assert.ok(w.savedDrinks.some((d) => d.name === 'Receita Real 12'));

  // Selecting a saved recipe for workshop does NOT create liquid in empty cup or empty kettle
  const dryWorld: WorldState = {
    ...w,
    currentDrink: null,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, fill: 0, heat: 0.2 },
      bule: { ...w.tableObjects.bule, fill: 0, heat: 0.2, kettleContent: null },
    },
  };
  const selected = selectSavedCoffeeRecipeForWorkshop(dryWorld, w.savedDrinks[0].id);
  assert.equal(selected.world.tableObjects.xicara.fill, 0);
  assert.equal(selected.world.tableObjects.bule.fill, 0);
  assert.equal(getTabletopWorkshopState(selected.world).recipeName, w.savedDrinks[0].name);
});


