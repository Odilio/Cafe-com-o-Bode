import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSugarOnWorkshopTable,
  beginBodeCoffeeReturn,
  BODE_COFFEE_SERVICE_TIMING,
  completeBodeCoffeeService,
  conserveTabletopCoffeeRecipe,
  consumeBodeCoffeeSip,
  crankGrinderOnTable,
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
import { saveCorrespondenceDraft } from './correspondence';
import { createExperienceClock } from './experienceClock';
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
import {
  exportFullPersonalBackupAsJson,
  exportPersonalWritingsAsJson,
  savePersonalJar003,
  setUltimoGoleDraft,
} from './ultimoGole';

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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
      bule: { ...workshopWorld.tableObjects.bule, fill: 0.9, heat: 0.92 },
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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

test('§10.8 Cancelamento de temporizadores de serviço ao trocar de partida/sessão', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let sessionToken = 1;
  let serviceSeq = 1;
  let activeTimers: Array<() => void> = [];
  let appliedPhases: string[] = [];

  const scheduleService = (seq: number, sess: number) => {
    activeTimers.push(
      clock.setTimeout(() => {
        if (seq !== serviceSeq || sess !== sessionToken) return;
        appliedPhases.push('drinking');
      }, BODE_COFFEE_SERVICE_TIMING.drinkAtMs),
      clock.setTimeout(() => {
        if (seq !== serviceSeq || sess !== sessionToken) return;
        appliedPhases.push('returning');
      }, BODE_COFFEE_SERVICE_TIMING.returnStartAtMs),
      clock.setTimeout(() => {
        if (seq !== serviceSeq || sess !== sessionToken) return;
        appliedPhases.push('complete');
      }, BODE_COFFEE_SERVICE_TIMING.completeAtMs)
    );
  };

  const cancelService = () => {
    serviceSeq += 1;
    sessionToken += 1;
    activeTimers.forEach((cancel) => cancel());
    activeTimers = [];
  };

  scheduleService(serviceSeq, sessionToken);
  clock.advanceVirtualMs(600);
  // Troca de partida antes de drinkAtMs -> cancela todos os temporizadores pendentes
  cancelService();
  clock.advanceVirtualMs(5000);
  assert.deepEqual(appliedPhases, [], 'Nenhum callback antigo de serviço pode disparar após troca de partida');
});

test('§10.9 Execução explícita da fase returning da xícara antes da conclusão', () => {
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
  let world = createInitialWorldState();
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
