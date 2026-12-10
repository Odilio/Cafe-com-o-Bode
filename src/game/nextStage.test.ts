import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSugarOnWorkshopTable,
  adjustGrinderFinenessOnTable,
  conserveTabletopCoffeeRecipe,
  crankGrinderOnTable,
  offerTabletopCupToBode,
  pourKettleIntoWorkshopCup,
  rebrewSavedCoffeeOnTable,
  selectWorkshopGrainOnTable,
  selectWorkshopVesselOnTable,
  setWorkshopAromaOnTable,
  stirCupOnWorkshopTable,
} from './coffeeWorkshop';
import {
  breakSealOnCorrespondence,
  clearCorrespondenceDraft,
  createPersonalCorrespondence,
  getAllCorrespondenceItems,
  saveCorrespondenceDraft,
  updateCorrespondencePaperState,
} from './correspondence';
import { createExperienceClock } from './experienceClock';
import {
  evaluateLivingCafeMoment,
  getAvailableLivingCafeMoments,
} from './livingWorld';
import {
  buildPersistentMaterialCatalog,
  getPersistentObjectsAtLocation,
  relocatePersistentObject,
} from './materialObjects';
import {
  applyOpticalLabToTable,
  deriveOpticalLabFromTable,
  detectOpticalVisualDiscoveries,
  evaluateOpticalLab,
} from './opticalLab';
import type { StorageLike } from './settings';
import {
  ACTIVE_SLOT_KEY,
  createInitialWorldState,
  hydrateWorldState,
  listSaveSlots,
  loadWorldFromSlot,
  SAVE_SLOTS_INDEX_KEY,
  saveWorldToSlot,
  STORAGE_KEY,
} from './storage';
import {
  exportFullPersonalBackupAsJson,
  exportPersonalWritingsAsJson,
  exportPersonalWritingsAsText,
  isUltimoGoleEpisodeUnlocked,
  savePersonalJar003,
} from './ultimoGole';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  public failOnKey: string | null = null;
  public failOnCallCount: number | null = null;
  private setCalls = 0;

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.setCalls += 1;
    if (this.failOnKey && key === this.failOnKey) {
      throw new Error(`Simulated QuotaExceededError on ${key}`);
    }
    if (this.failOnCallCount && this.setCalls === this.failOnCallCount) {
      throw new Error(`Simulated QuotaExceededError on write #${this.setCalls} (${key})`);
    }
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  keys(): string[] {
    return Array.from(this.map.keys());
  }
}

test('§1 Oficina material de café: gestos alteram a bebida real, geram receita e preparam configuração sem encher xícara ao selecionar receita salva', () => {
  let world = createInitialWorldState();
  world = {
    ...world,
    encounter001: { ...world.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.94, kettleContent: { kind: 'water' } },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  const grind = crankGrinderOnTable(world, 'finer');
  world = grind.world;
  assert.ok(grind.grindFineness > 56);
  // Grind 2 turns (8 g) required for a fresh infusion
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = selectWorkshopVesselOnTable(world, 'barro_escuro').world;
  world = setWorkshopAromaOnTable(world, 'cardamomo', true).world;
  world = pourKettleIntoWorkshopCup(world, 0.35).world;
  world = addSugarOnWorkshopTable(world).world;
  world = addSugarOnWorkshopTable(world).world;

  // Sugar was added WITHOUT stirring: xicara.stirred must be false
  assert.equal(world.tableObjects.xicara.sugarScoops, 2);
  assert.equal(world.tableObjects.xicara.stirred, false);

  // Conserve recipe directly from performed gestures
  const conserved = conserveTabletopCoffeeRecipe(world, 'Escuro sem mexer', 'Açúcar no fundo');
  assert.equal(conserved.ok, true);
  assert.ok(conserved.drink);
  world = conserved.world;
  assert.equal(conserved.drink.name, 'Escuro sem mexer');
  assert.equal(conserved.drink.grain, 'meia_noite');
  assert.equal(conserved.drink.vessel, 'barro_escuro');
  assert.equal(conserved.drink.aromaInfusion, true);
  assert.equal(conserved.drink.sugarScoops, 2);
  assert.equal(conserved.drink.stirred, false);

  // Stir the current cup, then select the saved recipe -> MUST only configure workshop table without mutating current cup
  world = stirCupOnWorkshopTable(world).world;
  assert.equal(world.tableObjects.xicara.stirred, true);
  const fillBeforeSelect = world.tableObjects.xicara.fill;

  const selected = rebrewSavedCoffeeOnTable(world, conserved.drink.id);
  assert.ok(selected.drink);
  assert.equal(selected.world.tableObjects.xicara.stirred, true);
  assert.equal(selected.world.tableObjects.xicara.fill, fillBeforeSelect);
  assert.equal(selected.world.coffeeWorkshopTable?.grain, 'meia_noite');
  assert.equal(selected.world.coffeeWorkshopTable?.vessel, 'barro_escuro');
  assert.equal(selected.world.coffeeWorkshopTable?.aromaInfusion, true);
});

test('§1 Oficina material de café: preparo manual preserva stirred explicitamente e seleção de receita não sobrescreve xícara', () => {
  let world = createInitialWorldState();
  world = {
    ...world,
    encounter001: { ...world.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...world.tableObjects,
      bule: { ...world.tableObjects.bule, fill: 0.9, heat: 0.88, kettleContent: { kind: 'water' } },
      xicara: { ...world.tableObjects.xicara, fill: 0, heat: 0.2, sugarScoops: 0, stirred: false },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'raiz_funda').world;
  world = adjustGrinderFinenessOnTable(world, 40).world;
  world = setWorkshopAromaOnTable(world, 'cedro_fumaca', false).world;
  world = selectWorkshopVesselOnTable(world, 'porcelana_branca').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.8).world;
  world = addSugarOnWorkshopTable(world).world;

  const brewed = conserveTabletopCoffeeRecipe(world, 'Café 008 Sem Mexer', 'Doce no fundo');
  assert.equal(brewed.ok, true);
  assert.ok(brewed.drink);
  assert.equal(brewed.drink.stirred, false);
  assert.equal(brewed.world.tableObjects.xicara.stirred, false);

  const selected = rebrewSavedCoffeeOnTable(
    {
      ...brewed.world,
      tableObjects: {
        ...brewed.world.tableObjects,
        xicara: { ...brewed.world.tableObjects.xicara, stirred: true },
      },
    },
    brewed.drink.id
  );
  assert.equal(selected.world.tableObjects.xicara.stirred, true);
  assert.equal(selected.world.coffeeWorkshopTable?.grain, 'raiz_funda');
  assert.equal(selected.world.coffeeWorkshopTable?.grindFineness, 40);
});

test('§1 Entregar fisicamente a xícara ao Bode: encena receber->beber->sorrir, consome gole e reage aos atributos reais', () => {
  let world = createInitialWorldState();
  // Empty cup is politely declined
  world = {
    ...world,
    encounter001: { ...world.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...world.tableObjects,
      xicara: { ...world.tableObjects.xicara, fill: 0.05 },
    },
  };
  const emptyOffer = offerTabletopCupToBode(world);
  assert.equal(emptyOffer.accepted, false);

  // Grind 8 g, pour into empty cup, add sugar without stirring, and offer
  world = {
    ...world,
    tableObjects: {
      ...world.tableObjects,
      xicara: { ...world.tableObjects.xicara, fill: 0, active: false },
      bule: { ...world.tableObjects.bule, fill: 0.95, heat: 0.92, kettleContent: { kind: 'water' } },
    },
    currentDrink: null,
  };
  world = selectWorkshopGrainOnTable(world, 'meia_noite').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = crankGrinderOnTable(world, 'turn').world;
  world = pourKettleIntoWorkshopCup(world, 0.7).world;
  world = addSugarOnWorkshopTable(world).world;
  const fillBefore = world.tableObjects.xicara.fill;

  const offered = offerTabletopCupToBode(world);
  assert.equal(offered.accepted, true);
  assert.deepEqual(offered.bodePoseSequence, ['servir_cafe', 'beber', 'sorriso_discreto']);
  assert.equal(offered.world.servedBodeCount, 1);
  assert.ok(offered.world.tableObjects.xicara.fill < fillBefore);
  assert.match(offered.reaction, /fundo da porcelana/i);
  assert.match(offered.reaction, /torra escura/i);
});

test('§2 Luz e sombra: estado óptico unificado entre mesa e caderno + descobertas visuais naturais', () => {
  let world = createInitialWorldState();

  // Apply burgundy cloth + lit candle + low overhead lamp
  world = applyOpticalLabToTable(world, {
    overheadOn: false,
    candleLit: true,
    clothOcclusion: 0.85,
    porcelainProximity: 0.3,
    candleAngleDeg: -45,
    mirrorAngleDeg: 135,
    spoonAngleDeg: 5,
  });

  const derived = deriveOpticalLabFromTable(world);
  assert.equal(derived.overheadOn, false);
  assert.equal(derived.candleLit, true);
  assert.ok(derived.clothOcclusion >= 0.85);
  assert.equal(world.tableObjects.pano.active, true);
  assert.equal(world.tableObjects.espelho.angle, 135);
  assert.equal(world.tableObjects.colher.angle, 5);

  const evalRes = evaluateOpticalLab(derived);
  const discoveries = detectOpticalVisualDiscoveries(derived, evalRes);
  const ids = discoveries.map((d) => d.id);
  assert.ok(ids.includes('halo_bordo'));
  assert.ok(ids.includes('penumbra_silenciosa'));
});

test('§3 Materialidade dos objetos pessoais: fonte única de verdade ao recolocar entre gaveta, prateleira e mesa', () => {
  let world = createInitialWorldState();
  world = savePersonalJar003(world, 'Vento frio', 'prateleira', 'Anotação silenciosa');
  assert.equal(getPersistentObjectsAtLocation(world, 'prateleira').length, 1);
  assert.equal(getPersistentObjectsAtLocation(world, 'mesa').length, 0);

  // Relocate jar to table
  world = relocatePersistentObject(world, 'vestigio_frasco_003', 'mesa');
  assert.equal(getPersistentObjectsAtLocation(world, 'prateleira').length, 0);
  assert.equal(getPersistentObjectsAtLocation(world, 'mesa').length, 1);
  assert.equal(world.personalNotebook.personalJar003?.location, 'mesa');

  // Relocate jar to drawer
  world = relocatePersistentObject(world, 'vestigio_frasco_003', 'gaveta');
  assert.equal(getPersistentObjectsAtLocation(world, 'gaveta').length, 1);
  const catalog = buildPersistentMaterialCatalog(world);
  const jarObj = catalog.find((o) => o.id === 'vestigio_frasco_003');
  assert.equal(jarObj?.visualState, 'labeled');
  assert.equal(jarObj?.location, 'gaveta');
});

test('§4 Caderno e correspondência: exportação inclui correspondência (com sigilo de lacre), rascunho persiste e peças não truncam em 30', () => {
  let world = createInitialWorldState();

  // Save correspondence draft -> hydrate -> must persist
  world = saveCorrespondenceDraft(world, {
    title: 'Rascunho de chuva',
    body: 'Ainda estou pensando nas palavras certas.',
    location: 'gaveta',
    waxColor: 'ocre',
    foldLevel: 1,
    inEnvelope: false,
    sealed: false,
  });
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(world)));
  assert.equal(hydrated.personalNotebook.correspondenceDraft?.title, 'Rascunho de chuva');
  assert.equal(hydrated.personalNotebook.correspondenceDraft?.foldLevel, 1);

  // Create open letter and sealed letter (creating clears draft)
  const openRes = createPersonalCorrespondence(hydrated, {
    title: 'Carta Aberta na Gaveta',
    body: 'Texto aberto visível na exportação comum.',
    location: 'gaveta',
    waxColor: 'bordo',
    sealed: false,
    foldLevel: 1,
  });
  world = openRes.world;
  assert.equal(world.personalNotebook.correspondenceDraft, null);

  const sealedRes = createPersonalCorrespondence(world, {
    title: 'Carta Lacrada Secreta',
    body: 'SEGREDO_QUE_NAO_SAI_NO_EXPORT_COMUM',
    location: 'prateleira',
    waxColor: 'cinza',
    sealed: true,
  });
  world = sealedRes.world;

  // Tactile manipulation: fold -> envelope -> seal on open letter, then break seal
  world = updateCorrespondencePaperState(world, openRes.letter.id, 'envelope');
  world = updateCorrespondencePaperState(world, openRes.letter.id, 'seal', 'ocre');
  let all = getAllCorrespondenceItems(world);
  assert.equal(all.find((c) => c.id === openRes.letter.id)?.sealed, true);

  world = breakSealOnCorrespondence(world, openRes.letter.id);
  all = getAllCorrespondenceItems(world);
  assert.equal(all.find((c) => c.id === openRes.letter.id)?.sealed, false);
  assert.equal(all.find((c) => c.id === openRes.letter.id)?.sealBroken, true);

  // TXT export includes open letter text, redacts sealed letter secret
  const txt = exportPersonalWritingsAsText(world);
  assert.match(txt, /Carta Aberta na Gaveta/);
  assert.match(txt, /Texto aberto visível na exportação comum/);
  assert.match(txt, /Carta Lacrada Secreta/);
  assert.doesNotMatch(txt, /SEGREDO_QUE_NAO_SAI_NO_EXPORT_COMUM/);

  // Open JSON export includes correspondenciasPessoais array and redacts sealed letter secret
  const openJson = JSON.parse(exportPersonalWritingsAsJson(world));
  assert.equal(openJson.correspondenciasPessoais.length, 2);
  const sealedInOpen = openJson.correspondenciasPessoais.find(
    (c: { title: string }) => c.title === 'Carta Lacrada Secreta'
  );
  assert.equal(sealedInOpen.sealed, true);
  assert.doesNotMatch(JSON.stringify(sealedInOpen), /SEGREDO_QUE_NAO_SAI_NO_EXPORT_COMUM/);

  // Full backup JSON includes unredacted sealed letter body
  const fullJson = JSON.parse(exportFullPersonalBackupAsJson(world));
  const sealedInBackup = fullJson.correspondenciasPessoais.find(
    (c: { title: string }) => c.title === 'Carta Lacrada Secreta'
  );
  assert.equal(sealedInBackup.paper.frontBody, 'SEGREDO_QUE_NAO_SAI_NO_EXPORT_COMUM');

  // Clear draft helper works cleanly
  world = saveCorrespondenceDraft(world, {
    title: 'Temp',
    body: 'Temp',
    location: 'gaveta',
    waxColor: 'bordo',
    foldLevel: 0,
    inEnvelope: false,
    sealed: false,
  });
  world = clearCorrespondenceDraft(world);
  assert.equal(world.personalNotebook.correspondenceDraft, null);

  // Verify >35 creative pieces survive serialization & hydration without silent 30-item truncation
  const manyPieces = Array.from({ length: 36 }, (_, idx) => ({
    id: `piece_${idx}`,
    kind: 'palavras' as const,
    title: `Peça ${idx + 1}`,
    summary: `Resumo ${idx + 1}`,
    content: `Conteúdo ${idx + 1}`,
    location: 'caderno' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  world = {
    ...world,
    personalNotebook: {
      ...world.personalNotebook,
      creativePieces: manyPieces,
    },
  };
  const hydratedMany = hydrateWorldState(JSON.parse(JSON.stringify(world)));
  assert.equal((hydratedMany.personalNotebook.creativePieces ?? []).length, 36);
});

test('§5 Presença viva da cafeteria: momentos silenciosos respeitam presença do gato preto e não produzem pontuação', () => {
  let world = createInitialWorldState();
  const earlyMoments = getAvailableLivingCafeMoments(world);
  assert.ok(earlyMoments.some((m) => m.id === 'olhar_chuva_juntos'));
  assert.equal(
    earlyMoments.some((m) => m.id === 'presenca_gato'),
    false
  );

  // Advance to Cup 004 where black cat arrives
  world = {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      activeEpisodeId: '004',
      completedEpisodes: ['001', '002', '003'],
    },
  };
  const laterMoments = getAvailableLivingCafeMoments(world);
  assert.ok(laterMoments.some((m) => m.id === 'presenca_gato'));

  const outcome = evaluateLivingCafeMoment(world, 'brincar_sombras');
  assert.ok(outcome.impression.length > 10);
  assert.ok(outcome.catNote && outcome.catNote.length > 10);
});

test('§6 Relógio da experiência: pausa congela timers e retoma exatamente pelo tempo restante', () => {
  const clock = createExperienceClock({ useNativeTimers: false });
  let fired = 0;
  clock.setTimeout(() => {
    fired += 1;
  }, 80);

  clock.advanceVirtualMs(30);
  clock.setPaused(true);
  clock.advanceVirtualMs(500);
  assert.equal(fired, 0, 'Timer must never fire while experience clock is paused');

  clock.setPaused(false);
  clock.advanceVirtualMs(49);
  assert.equal(fired, 0, 'Timer must preserve exact remaining ms after resume');
  clock.advanceVirtualMs(2);
  assert.equal(fired, 1, 'Timer must fire cleanly once remaining ms elapses');
});

test('§7 Integridade atômica do salvamento: rollback completo (inclusive removeItem em novo slot) em falhas de escrita', () => {
  const storage = new MemoryStorage();
  const worldA = createInitialWorldState();
  worldA.playerNotes = 'Versão segura no slot 1';
  const ok1 = saveWorldToSlot('slot_1', worldA, { label: 'Partida 1', storage });
  assert.equal(ok1.ok, true);

  // Scenario A: Creating a brand-new slot_2 fails when writing SAVE_SLOTS_INDEX_KEY -> slot_2 MUST be removed!
  const worldB = createInitialWorldState();
  worldB.playerNotes = 'Tentativa nova que falha no índice';
  storage.failOnKey = SAVE_SLOTS_INDEX_KEY;
  const failNew = saveWorldToSlot('slot_2', worldB, { label: 'Partida 2', storage });
  assert.equal(failNew.ok, false);
  storage.failOnKey = null;

  assert.equal(
    storage.keys().some((k) => k.includes('slot_2')),
    false,
    'Orphaned new slot key must be removed on rollback'
  );
  assert.equal(listSaveSlots(storage).length, 1);
  assert.equal(storage.getItem(ACTIVE_SLOT_KEY), 'slot_1');
  assert.equal(loadWorldFromSlot('slot_1', storage).state?.playerNotes, 'Versão segura no slot 1');

  // Scenario B: Overwriting slot_1 fails on STORAGE_KEY -> previous slot_1 payload & index restored cleanly!
  const worldC = createInitialWorldState();
  worldC.playerNotes = 'Sobrescrita que falha no final';
  storage.failOnKey = STORAGE_KEY;
  const failOverwrite = saveWorldToSlot('slot_1', worldC, { label: 'Partida 1 Alterada', storage });
  assert.equal(failOverwrite.ok, false);
  storage.failOnKey = null;

  assert.equal(loadWorldFromSlot('slot_1', storage).state?.playerNotes, 'Versão segura no slot 1');
  assert.equal(listSaveSlots(storage)[0]?.label, 'Partida 1');
});

test('§8 Disponibilidade narrativa: O Último Gole bloqueia abertura prematura de episódios futuros', () => {
  const world001 = createInitialWorldState();
  assert.equal(isUltimoGoleEpisodeUnlocked(world001, '007', { isSandbox: false }), false);
  assert.equal(isUltimoGoleEpisodeUnlocked(world001, '010', { isSandbox: false }), false);
  assert.equal(isUltimoGoleEpisodeUnlocked(world001, '001', { isSandbox: false }), false);

  const completed001 = {
    ...world001,
    dramaturgia: {
      ...world001.dramaturgia,
      completedEpisodes: ['001' as const],
    },
  };
  assert.equal(isUltimoGoleEpisodeUnlocked(completed001, '001', { isSandbox: false }), true);
  assert.equal(isUltimoGoleEpisodeUnlocked(completed001, '007', { isSandbox: false }), false);
});
