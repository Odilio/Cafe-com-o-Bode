import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSugarOnWorkshopTable,
  completeBodeCoffeeService,
  conserveTabletopCoffeeRecipe,
  consumeBodeCoffeeSip,
  crankGrinderOnTable,
  pourKettleIntoWorkshopCup,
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

  // Cold kettle in workshop stays cold
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.5, heat: 0.15 },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.15 },
    },
  };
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
