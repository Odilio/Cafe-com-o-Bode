import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clearRegisteredManuscriptsForTests,
  getAnatomiaUnveiling,
  getUnlockedAnatomiaUnveilings,
  isAnatomiaUnveilingUnlocked,
  markAnatomiaUnveilingRead,
  NIGREDO_UNVEILINGS,
  registerAuthorialUnveilingManuscript,
  TOTAL_ANATOMIA_UNVEILINGS,
} from './anatomiaInvisivel';
import { cafeAudio } from './audio';
import {
  addSugarOnWorkshopTable,
  conserveTabletopCoffeeRecipe,
  crankGrinderOnTable,
  deriveCoffeeWorkshopFromCup,
  fillKettleWithHotWaterOnTable,
  getBodeMaterialCoffeeReaction,
  pourKettleIntoWorkshopCup,
  rebrewSavedCoffeeOnTable,
  selectWorkshopGrainOnTable,
  selectWorkshopVesselOnTable,
  setWorkshopAromaOnTable,
  stirCupOnWorkshopTable,
} from './coffeeWorkshop';
import {
  breakSealOnCorrespondence,
  createPersonalCorrespondence,
  getAllCorrespondenceItems,
  registerAuthorialBodeLetter,
} from './correspondence';
import { createExperienceClock } from './experienceClock';
import {
  moveHeldKettle,
  moveTabletopCupFreely,
  pickUpKettle,
  stepFreeKettlePour,
  tiltKettleForPour,
} from './livingWorld';
import { accumulateIncrementalMotion } from './manipulationGrammar';
import {
  getPersistedChair009Position,
  getPersistentObjectsAtLocation,
  isDoorPaper010VisibleAtDoor,
  isSealedLetter007VisibleAtLimiar,
  relocatePersistentObject,
} from './materialObjects';
import { DEFAULT_OPTICAL_LAB_STATE, evaluateOpticalLab } from './opticalLab';
import { DEFAULT_GLOBAL_SETTINGS } from './settings';
import {
  createInitialWorldState,
  getNextAvailableSlotId,
  hydrateWorldState,
  listSaveSlots,
  loadWorldFromSlot,
  MAX_SAVE_SLOTS,
  SAVE_SLOT_PREFIX,
  saveWorldToSlot,
  STORAGE_KEY,
} from './storage';
import {
  clearUltimoGoleDraft,
  createBlankPaperSheet,
  deletePersonalWritingPage,
  discardUltimoGoleDraft,
  exportFullPersonalBackupAsJson,
  exportPersonalWritingsAsJson,
  getDraftMapFromWorld,
  getUnlockedSilenceCardEpisodes,
  isUltimoGoleEpisodeUnlocked,
  placePaperInEnvelope,
  saveChairPlacement009,
  saveDoorPaper010,
  saveSealedLetter007,
  SEALED_LETTER_PRIVACY_DISCLOSURE,
  sealEnvelopeWithWax,
  setUltimoGoleDraft,
  upsertPersonalWritingPage,
} from './ultimoGole';
import { createIsolatedRevisitSession, exitIsolatedRevisitSession } from './visitLifecycle';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('§1 Integral pause clock freezes active timers and resumes from exact remaining duration', () => {
  let fakeNow = 1000;
  const clock = createExperienceClock({
    useNativeTimers: false,
    nowProvider: () => fakeNow,
  });

  let firedAt = -1;
  clock.setTimeout(() => {
    firedAt = clock.nowMs();
  }, 500);

  fakeNow += 200;
  clock.advanceVirtualMs(200);
  assert.equal(firedAt, -1);

  clock.setPaused(true);
  // Real time & virtual advance while paused must NOT trigger timer or move experience time
  fakeNow += 5000;
  clock.advanceVirtualMs(2000);
  assert.equal(firedAt, -1);

  clock.setPaused(false);
  clock.advanceVirtualMs(250);
  assert.equal(firedAt, -1);
  clock.advanceVirtualMs(60);
  assert.ok(firedAt >= 500);
  clock.clearAll();
});

test('§13 Audio audit obeys master, mute, per-channel toggles, and integral pause across voice/narration', () => {
  cafeAudio.applyAudioSettings({
    ...DEFAULT_GLOBAL_SETTINGS,
    muted: false,
    masterVolume: 0.8,
    voiceVolume: 0.5,
    voiceEnabled: true,
  });
  cafeAudio.setPaused(false);

  const effectiveVoice = cafeAudio.getEffectiveVoiceOutputLevel();
  const auditRunning = cafeAudio.getAudioAuditState();
  assert.equal(auditRunning.paused, false);
  assert.ok(Math.abs(effectiveVoice - 0.4) < 1e-6);
  assert.ok(Math.abs(auditRunning.voiceEffective - auditRunning.masterEffective * 0.5) < 1e-6);

  cafeAudio.setPaused(true);
  assert.equal(cafeAudio.getEffectiveVoiceOutputLevel(), 0);
  assert.equal(cafeAudio.getAudioAuditState().paused, true);

  cafeAudio.setPaused(false);
  cafeAudio.applyAudioSettings({
    ...DEFAULT_GLOBAL_SETTINGS,
    muted: true,
  });
  assert.equal(cafeAudio.getEffectiveVoiceOutputLevel(), 0);

  // Restore clean unmuted default
  cafeAudio.applyAudioSettings(DEFAULT_GLOBAL_SETTINGS);
});

test('§2 Save integrity enforces MAX_SAVE_SLOTS, uses compact pointer, and recovers from corrupted slot via backup', () => {
  const storage = createMemoryStorage();
  const base = createInitialWorldState();

  for (let i = 1; i <= MAX_SAVE_SLOTS; i++) {
    const slotId = `slot_${i}`;
    const res = saveWorldToSlot(slotId, base, { label: `Partida ${i}`, storage });
    assert.equal(res.ok, true);
  }

  const slots = listSaveSlots(storage);
  assert.equal(slots.length, MAX_SAVE_SLOTS);
  assert.equal(getNextAvailableSlotId(slots), null);

  // Attempting to create a 7th slot must fail cleanly without overwriting (V44 Item 10 strict canonical 6-slot contract)
  const seventh = saveWorldToSlot('slot_7', base, { label: 'Excedente', storage });
  assert.equal(seventh.ok, false);
  assert.equal(seventh.code, 'INVALID_SLOT');

  // Legacy STORAGE_KEY should hold a compact pointer rather than a full world copy
  const pointerRaw = storage.getItem(STORAGE_KEY) ?? '';
  assert.ok(pointerRaw.includes('__slotPointer'));
  assert.ok(pointerRaw.length < 300);

  // Re-save slot_1 once so backup key holds the intact prior version, then corrupt primary slot_1
  saveWorldToSlot('slot_1', base, { label: 'Partida 1 atualizada', storage });
  const slot1Key = `${SAVE_SLOT_PREFIX}slot_1`;
  storage.setItem(slot1Key, '{CORRUPTED_JSON');
  const recovered = loadWorldFromSlot('slot_1', storage);
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recoveredFromBackup, true);
  assert.ok(recovered.state);
});

test('§3 Cup 001 personal writing deletion never resurrects after save/reload', () => {
  const storage = createMemoryStorage();
  let world = createInitialWorldState();
  world.encounter001.goleDeSilencioNote = 'Anotação inicial da primeira manhã';

  world = upsertPersonalWritingPage(world, {
    id: 'ultimo_gole_writing_001',
    title: 'A primeira página',
    episodeId: '001',
    body: 'Anotação inicial da primeira manhã',
  });
  assert.equal(world.personalNotebook.writings.length, 1);

  world = deletePersonalWritingPage(world, 'ultimo_gole_writing_001');
  assert.equal(world.personalNotebook.writings.length, 0);
  assert.equal(world.encounter001.goleDeSilencioNote, '');
  assert.equal(world.personalNotebook.legacy001NoteMigrated, true);
  assert.ok(world.personalNotebook.deletedWritingIds?.includes('ultimo_gole_writing_001'));

  saveWorldToSlot('slot_1', world, { label: 'Teste 001', storage });
  const reloaded = loadWorldFromSlot('slot_1', storage);
  assert.equal(reloaded.ok, true);
  assert.equal(reloaded.state!.personalNotebook.writings.length, 0);

  // Even hydrating a legacy payload with tombstone preserves deletion
  const hydrated = hydrateWorldState({
    ...reloaded.state!,
    encounter001: {
      ...reloaded.state!.encounter001,
      goleDeSilencioNote: 'Texto antigo residual',
    },
  });
  assert.equal(hydrated.personalNotebook.writings.length, 0);
});

test('§2 Per-slot persisted drafts survive reload and stay isolated per save slot', () => {
  const storage = createMemoryStorage();
  let slotA = createInitialWorldState();
  slotA = setUltimoGoleDraft(slotA, '001', {
    prompt001A: 'Rascunho privado do Slot A',
    prompt001B: '',
    body001: 'Ainda pensando',
  });
  saveWorldToSlot('slot_1', slotA, { label: 'Slot A', storage });

  const slotB = createInitialWorldState();
  saveWorldToSlot('slot_2', slotB, { label: 'Slot B', storage });

  const loadedA = loadWorldFromSlot('slot_1', storage).state!;
  const loadedB = loadWorldFromSlot('slot_2', storage).state!;

  assert.equal(getDraftMapFromWorld(loadedA)['001']?.prompt001A, 'Rascunho privado do Slot A');
  assert.equal(getDraftMapFromWorld(loadedB)['001'], undefined);

  const discarded = discardUltimoGoleDraft(loadedA, '001');
  assert.equal(getDraftMapFromWorld(discarded)['001'], undefined);

  const savedClear = clearUltimoGoleDraft(loadedA, '001');
  assert.equal(getDraftMapFromWorld(savedClear)['001'], undefined);
});

test('§3 Open JSON export redacts sealed Cup 007 letter while full backup includes it with privacy disclosure', () => {
  let world = createInitialWorldState();
  let paper = createBlankPaperSheet('Carta privada', 1, 0);
  paper = { ...paper, frontPromptValues: ['Segredo guardado na cera'], frontBody: 'Linha íntima' };
  paper = placePaperInEnvelope(paper);
  paper = sealEnvelopeWithWax(paper, 'bordo');
  world = saveSealedLetter007(world, paper, 'porta');

  const openJson = exportPersonalWritingsAsJson(world);
  assert.equal(openJson.includes('Segredo guardado na cera'), false);
  assert.equal(openJson.includes('Linha íntima'), false);
  assert.ok(openJson.includes('conteudoOmitidoPorLacre'));

  const fullBackupJson = exportFullPersonalBackupAsJson(world);
  assert.ok(fullBackupJson.includes('Segredo guardado na cera'));
  assert.ok(fullBackupJson.includes(SEALED_LETTER_PRIVACY_DISCLOSURE));
});

test('§3 Isolated sandbox revisit never mutates main campaign writings, drafts, or notes while preserving preferences', () => {
  let campaign = createInitialWorldState();
  campaign.dramaturgia.completedEpisodes = ['001', '002'];
  campaign.dramaturgia.activeEpisodeId = '003';
  campaign.playerNotes = 'Nota principal da campanha';
  campaign = upsertPersonalWritingPage(campaign, {
    id: 'page_main',
    title: 'Folha Principal',
    body: 'Texto que não deve se perder',
  });

  const session = createIsolatedRevisitSession(campaign, '001');
  let mutatedSandbox = upsertPersonalWritingPage(session.revisitWorld, {
    id: 'page_sandbox_only',
    title: 'Temporária',
    body: 'Deve desaparecer ao sair',
  });
  mutatedSandbox = {
    ...mutatedSandbox,
    playerNotes: 'Alterado no sandbox',
    muted: true,
    largeText: true,
  };

  const restored = exitIsolatedRevisitSession(session.campaignBackup, mutatedSandbox);
  assert.equal(restored.playerNotes, 'Nota principal da campanha');
  assert.equal(restored.personalNotebook.writings.some((w) => w.id === 'page_sandbox_only'), false);
  assert.equal(restored.personalNotebook.writings.some((w) => w.id === 'page_main'), true);
  assert.equal(restored.muted, true);
  assert.equal(restored.largeText, true);
});

test('§7 Centralized narrative availability gating prevents future mornings leaking into Morning 001', () => {
  const fresh = createInitialWorldState();
  // Before reaching mov8_silencio_livre, even Morning 001's closing does not spoil prematurely
  assert.equal(isUltimoGoleEpisodeUnlocked(fresh, '001'), false);
  assert.equal(isUltimoGoleEpisodeUnlocked(fresh, '002'), false);
  assert.equal(getUnlockedSilenceCardEpisodes(fresh).length, 0);

  // Once Morning 001 reaches free silence, ONLY 001 unlocks — never 002..010
  fresh.encounter001.stepId = 'mov8_silencio_livre';
  assert.equal(isUltimoGoleEpisodeUnlocked(fresh, '001'), true);
  assert.equal(isUltimoGoleEpisodeUnlocked(fresh, '002'), false);
  assert.equal(isUltimoGoleEpisodeUnlocked(fresh, '007'), false);
  assert.equal(isUltimoGoleEpisodeUnlocked(fresh, '010'), false);

  const unlockedCards = getUnlockedSilenceCardEpisodes(fresh);
  assert.deepEqual(unlockedCards, ['001']);
});

test('§4 & §6 Shared material object relocation moves Cup 007 letter out of Limiar and into Gaveta Pessoal', () => {
  let world = createInitialWorldState();
  let paper = createBlankPaperSheet('Carta 007', 1, 0);
  paper = placePaperInEnvelope(paper);
  paper = sealEnvelopeWithWax(paper, 'ocre');
  world = saveSealedLetter007(world, paper, 'porta');

  assert.equal(isSealedLetter007VisibleAtLimiar(world), true);
  assert.equal(getPersistentObjectsAtLocation(world, 'gaveta').length, 0);

  const letterId = world.personalNotebook.sealedLetter007!.id;
  world = relocatePersistentObject(world, letterId, 'gaveta');

  assert.equal(isSealedLetter007VisibleAtLimiar(world), false);
  assert.equal(getPersistentObjectsAtLocation(world, 'gaveta').some((o) => o.id === letterId), true);

  // Cup 010 door paper visibility also tracks relocation cleanly
  const paper010 = createBlankPaperSheet('Testemunha', 1, 0);
  world = saveDoorPaper010(world, paper010, 'porta');
  assert.equal(isDoorPaper010VisibleAtDoor(world), true);
  world = relocatePersistentObject(world, world.personalNotebook.doorPaper010!.id, 'caderno');
  assert.equal(isDoorPaper010VisibleAtDoor(world), false);
});

test('§6 Cup 009 adult chair visual placement persists accurately', () => {
  let world = createInitialWorldState();
  world.encounter009.silentPourOccurred = true;
  assert.equal(getPersistedChair009Position(world), 'junto_mesa');

  const res1 = saveChairPlacement009(world, {
    position: 'inclinada_janela',
    secondCupBeforeChair: true,
    dwelledInSilence: true,
  });
  assert.equal(res1.allowed, true);
  world = res1.world;
  assert.equal(getPersistedChair009Position(world), 'inclinada_janela');

  const res2 = saveChairPlacement009(world, {
    position: 'afastada',
    secondCupBeforeChair: false,
    dwelledInSilence: true,
  });
  assert.equal(res2.allowed, true);
  world = res2.world;
  assert.equal(getPersistedChair009Position(world), 'afastada');
});

test('§4 Real cup (x,y) pouring hit-check stops pouring when cup moves away & stationary hold adds zero motion', () => {
  let world = createInitialWorldState();
  world.encounter001.coffeeServedInEncounter = true;
  world.encounter001.stepId = 'mov8_silencio_livre';
  world.tableObjects.xicara.fill = 0.2;
  const cupX = world.tableObjects.xicara.x;
  const cupY = world.tableObjects.xicara.y;

  const picked = pickUpKettle(world);
  assert.equal(picked.changed, true);
  world = picked.world;
  world = moveHeldKettle(world, cupX, cupY).world;
  world = tiltKettleForPour(world, true).world;
  assert.equal(world.kettleService?.overCup, true);

  const afterPour = stepFreeKettlePour(world, 250).world;
  assert.ok(afterPour.tableObjects.xicara.fill > 0.2);

  // Move cup far away from the tilted kettle — overCup & pouring must stop immediately
  const movedAway = moveTabletopCupFreely(afterPour, cupX + 260, cupY + 120).world;
  assert.equal(movedAway.kettleService?.overCup, false);
  const fillBeforeTick = movedAway.tableObjects.xicara.fill;
  const afterMovedTick = stepFreeKettlePour(movedAway, 400).world;
  assert.equal(afterMovedTick.tableObjects.xicara.fill, fillBeforeTick);

  // Zero-motion hold adds zero progress; real incremental steps accumulate
  const held = accumulateIncrementalMotion(
    0.2,
    { x: 100, y: 100 },
    { x: 100.5, y: 100.2 },
    { inContactArea: true, distanceForFullProgress: 120, minStepPx: 2 }
  );
  assert.equal(held.moved, false);
  assert.equal(held.nextProgress, 0.2);

  const dragged = accumulateIncrementalMotion(
    0.2,
    { x: 100, y: 100 },
    { x: 130, y: 100 },
    { inContactArea: true, distanceForFullProgress: 120, minStepPx: 2 }
  );
  assert.equal(dragged.moved, true);
  assert.ok(dragged.nextProgress > 0.2);
});

test('§8 Optical light & shadow lab responds continuously to cloth filtering and candle state', () => {
  const harsh = evaluateOpticalLab({
    ...DEFAULT_OPTICAL_LAB_STATE,
    overheadOn: true,
    clothOcclusion: 0,
    candleLit: false,
  });
  const warmFiltered = evaluateOpticalLab({
    ...DEFAULT_OPTICAL_LAB_STATE,
    overheadOn: true,
    clothOcclusion: 0.9,
    candleLit: true,
  });

  assert.ok(harsh.glareIntensity > warmFiltered.glareIntensity);
  assert.ok(warmFiltered.warmthBalance > harsh.warmthBalance);
  assert.ok(warmFiltered.shadowSoftness > harsh.shadowSoftness);
});

test('§9 Real material coffee workshop reflects cup state, re-brews cleanly, and yields sensory non-diagnostic Bode reaction', () => {
  let world = createInitialWorldState();
  world.tableObjects.xicara.fill = 0.64;
  world.encounter001.coffeeServedInEncounter = true;
  world.tableObjects.bule.fill = 0.9;
  world.tableObjects.bule.heat = 0.78;
  world.tableObjects.xicara.fill = 0.64;
  world.tableObjects.xicara.heat = 0.78;
  world.tableObjects.xicara.sugarScoops = 2;
  world.tableObjects.xicara.stirred = true;

  const derived = deriveCoffeeWorkshopFromCup(world);
  assert.equal(derived.fill, 0.64);
  assert.equal(derived.sugarScoops, 2);
  assert.equal(derived.stirred, true);

  // Real material workshop preparation on an empty cup
  let prepWorld: typeof world = {
    ...world,
    currentDrink: null,
    tableObjects: {
      ...world.tableObjects,
      xicara: {
        ...world.tableObjects.xicara,
        fill: 0,
        heat: 0.2,
        sugarScoops: 0,
        stirred: false,
      },
    },
  };
  prepWorld = fillKettleWithHotWaterOnTable(prepWorld).world;
  prepWorld = selectWorkshopGrainOnTable(prepWorld, 'cinza_antiga').world;
  prepWorld = setWorkshopAromaOnTable(prepWorld, 'cardamomo', true).world;
  prepWorld = selectWorkshopVesselOnTable(prepWorld, 'barro_escuro').world;
  prepWorld = crankGrinderOnTable(prepWorld, 'turn').world;
  prepWorld = crankGrinderOnTable(prepWorld, 'turn').world;
  prepWorld = pourKettleIntoWorkshopCup(prepWorld, 0.64).world;
  prepWorld = addSugarOnWorkshopTable(prepWorld).world;
  prepWorld = addSugarOnWorkshopTable(prepWorld).world;
  prepWorld = stirCupOnWorkshopTable(prepWorld).world;

  const brewed = conserveTabletopCoffeeRecipe(prepWorld, 'Café de Cedro da Oitava');
  assert.equal(brewed.ok, true);
  assert.ok(brewed.drink);
  assert.equal(brewed.drink.name, 'Café de Cedro da Oitava');
  assert.equal(brewed.world.tableObjects.xicara.sugarScoops, 2);
  assert.equal(brewed.world.tableObjects.xicara.stirred, true);

  // Re-brew selection in another morning configures workshop without filling empty cup
  const nextMorning: typeof brewed.world = {
    ...brewed.world,
    tableObjects: {
      ...brewed.world.tableObjects,
      xicara: { ...brewed.world.tableObjects.xicara, fill: 0, heat: 0.2, sugarScoops: 0 },
    },
  };
  const rebrewed = rebrewSavedCoffeeOnTable(nextMorning, brewed.drink.id);
  assert.equal(rebrewed.world.tableObjects.xicara.fill, 0);
  assert.equal(rebrewed.world.tableObjects.xicara.sugarScoops, 0);
  assert.equal(rebrewed.world.coffeeWorkshopTable?.grain, 'cinza_antiga');
  assert.equal(rebrewed.world.coffeeWorkshopTable?.vessel, 'barro_escuro');
  assert.equal(rebrewed.world.coffeeWorkshopTable?.aroma, 'cardamomo');
  assert.equal(rebrewed.world.coffeeWorkshopTable?.aromaInfusion, true);

  const reaction = getBodeMaterialCoffeeReaction(brewed.drink);
  assert.ok(reaction.includes('O Bode'));
  assert.equal(/ansiedade|trauma|diagnóstico|depress|personalidade/i.test(reaction), false);
});

test('§10 Unified silent correspondence breaks seals cleanly and keeps zero automated intimate replies', () => {
  let world = createInitialWorldState();
  const created = createPersonalCorrespondence(world, {
    title: 'Carta para outra manhã',
    body: 'Guardo estas palavras quietas.',
    location: 'gaveta',
    waxColor: 'bordo',
    sealed: true,
  });
  world = created.world;

  // Creating a personal letter produces zero automated Bode response
  assert.equal(getAllCorrespondenceItems(world).filter((c) => c.author === 'bode').length, 0);
  assert.equal(created.letter.sealed, true);
  assert.equal(created.letter.sealBroken, false);

  world = breakSealOnCorrespondence(world, created.letter.id);
  const opened = getAllCorrespondenceItems(world).find((c) => c.id === created.letter.id);
  assert.equal(opened?.sealed, false);
  assert.equal(opened?.sealBroken, true);

  // Future authorial Bode letter hook works independently when invoked explicitly
  world = registerAuthorialBodeLetter(world, {
    id: 'bode_carta_autoral_exemplo',
    title: 'Nota deixada junto ao bule',
    body: 'O café esfria devagar quando ninguém tem pressa.',
    originEpisodeId: '014',
  });
  assert.equal(getAllCorrespondenceItems(world).filter((c) => c.author === 'bode').length, 1);
});

test('§14 A Anatomia do Invisível preserves 22-unveiling scope, stays strictly locked in 001–010, and unlocks I — O Exílio only after 017 + ruptura_1', () => {
  clearRegisteredManuscriptsForTests();
  assert.equal(TOTAL_ANATOMIA_UNVEILINGS, 22);
  assert.equal(NIGREDO_UNVEILINGS.length, 5);

  const earlyWorld = createInitialWorldState();
  earlyWorld.dramaturgia.completedEpisodes = [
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
  assert.equal(isAnatomiaUnveilingUnlocked(earlyWorld, 'nigredo_1_exilio'), false);
  assert.equal(getUnlockedAnatomiaUnveilings(earlyWorld).length, 0);

  // Completing 017 alone is NOT enough without ruptura_1
  const beforeRuptura = createInitialWorldState();
  beforeRuptura.dramaturgia.completedEpisodes = ['017'];
  assert.equal(isAnatomiaUnveilingUnlocked(beforeRuptura, 'nigredo_1_exilio'), false);

  // Completing BOTH 017 and ruptura_1 unlocks I — O Exílio cleanly
  const afterRuptura1 = createInitialWorldState();
  afterRuptura1.dramaturgia.completedEpisodes = ['017', 'ruptura_1'];
  assert.equal(isAnatomiaUnveilingUnlocked(afterRuptura1, 'nigredo_1_exilio'), true);
  assert.equal(isAnatomiaUnveilingUnlocked(afterRuptura1, 'nigredo_2_matriz'), false);

  // Official verbatim authorial manuscript is registered for I — O Exílio; unreleased II–V stay null
  const exilio = getAnatomiaUnveiling('nigredo_1_exilio');
  assert.equal(exilio?.subtitle, 'Aquilo que a sombra aprisiona');
  assert.ok(exilio?.manuscriptParagraphs && exilio.manuscriptParagraphs.length > 100);
  assert.ok(
    exilio.manuscriptParagraphs[0].startsWith(
      'Depois do espelho, o Bode cobriu o vidro com o pano e foi lavar as xícaras.'
    )
  );
  assert.equal(
    exilio.manuscriptParagraphs[exilio.manuscriptParagraphs.length - 1],
    'Na manhã seguinte, tentei colocar cada coisa no lugar. Foi assim que descobri o tamanho do meu medo.'
  );
  assert.equal(
    exilio.manuscriptParagraphs.some((p) => p.includes('Antes da sorte, havia dois bodes.')),
    true
  );
  assert.equal(
    exilio.manuscriptParagraphs.some((p) =>
      p.includes('Dobrei as folhas e guardei-as no bolso do casaco.')
    ),
    true
  );
  assert.equal(
    exilio.manuscriptParagraphs.some((p) =>
      p.includes('Uma prisão também pode ser muito bem arrumada.')
    ),
    true
  );
  assert.equal(getAnatomiaUnveiling('nigredo_2_matriz')?.manuscriptParagraphs, null);

  registerAuthorialUnveilingManuscript('nigredo_2_matriz', [
    'Parágrafo autoral inserido integralmente.',
  ]);
  assert.deepEqual(getAnatomiaUnveiling('nigredo_2_matriz')?.manuscriptParagraphs, [
    'Parágrafo autoral inserido integralmente.',
  ]);

  const marked = markAnatomiaUnveilingRead(afterRuptura1, 'nigredo_1_exilio');
  assert.ok(marked.personalNotebook.anatomiaReadIds?.includes('nigredo_1_exilio'));
  clearRegisteredManuscriptsForTests();
});
