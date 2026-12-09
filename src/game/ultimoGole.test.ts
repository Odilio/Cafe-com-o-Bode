import test from 'node:test';
import assert from 'node:assert/strict';
import { cafeAudio } from './audio';
import { createInitialWorldState, hydrateWorldState } from './storage';
import {
  addInkStrokeToPaper,
  canOpenUltimoGoleForEpisode,
  clearInkStrokesOnPaper,
  createBlankPaperSheet,
  createFreeWritingPage,
  createInitialFireComposition,
  createInitialSimNaoComposition,
  deletePersonalVestige,
  deletePersonalWritingPage,
  describeFireVessel,
  describeSimNaoRelation,
  exportPersonalWritingsAsJson,
  exportPersonalWritingsAsText,
  finalizeUltimoGoleWritingPage,
  flipPaperSheet,
  foldPaperSheet,
  formatSilenceCardPlainText,
  getCadernoPersonalityTraits,
  getRetrievablePersonalCreationsForRuptura,
  GOLE_DE_SILENCIO_CARDS,
  moveSimNaoCard,
  placePaperInEnvelope,
  relocatePersonalVestige,
  reorderPersonalWritingPage,
  reopenSealedLetter007AtLimiar,
  saveChairPlacement009,
  saveCup008PersonalCoffee,
  saveDoorPaper010,
  savePersonalJar003,
  saveSealedLetter007,
  sealEnvelopeWithWax,
  tearPaperSheet,
  toggleSavedSilenceCard,
  ULTIMO_GOLE_EPISODES,
  undoInkStrokeOnPaper,
  unfoldPaperSheet,
  unsealEnvelope,
  upsertPersonalWritingPage,
  writeOnPaperSheet,
} from './ultimoGole';

test('§4 shared paper grammar: write, draw, undo, flip, fold, tear without losing text, envelope & wax seal', () => {
  let sheet = createBlankPaperSheet('Folha de teste', 2, 1);
  assert.equal(sheet.activeSide, 'front');
  assert.equal(sheet.foldLevel, 0);
  assert.equal(sheet.torn, false);
  assert.equal(sheet.sealed, false);

  sheet = writeOnPaperSheet(sheet, {
    frontPromptIndex: 0,
    frontPromptValue: 'Silêncio',
    frontBody: 'Escrito na frente.',
    backBody: 'Escrito no verso.',
  });
  sheet = addInkStrokeToPaper(sheet, {
    id: 'stroke_1',
    color: '#2c1e14',
    width: 2,
    points: [
      { x: 10, y: 12 },
      { x: 40, y: 24 },
    ],
  });
  assert.equal(sheet.strokes.length, 1);

  sheet = undoInkStrokeOnPaper(sheet);
  assert.equal(sheet.strokes.length, 0);
  sheet = addInkStrokeToPaper(sheet, {
    id: 'stroke_2',
    color: '#5c231c',
    width: 3,
    points: [
      { x: 5, y: 5 },
      { x: 18, y: 20 },
    ],
  });
  sheet = clearInkStrokesOnPaper(sheet);
  assert.equal(sheet.strokes.length, 0);

  sheet = flipPaperSheet(sheet);
  assert.equal(sheet.activeSide, 'back');

  sheet = foldPaperSheet(sheet);
  assert.equal(sheet.foldLevel, 1);
  sheet = foldPaperSheet(sheet);
  assert.equal(sheet.foldLevel, 2);
  sheet = unfoldPaperSheet(sheet);
  assert.equal(sheet.foldLevel, 0);

  // Symbolic tearing preserves all front/back writings without deletion
  sheet = tearPaperSheet(sheet, 'side_b');
  assert.equal(sheet.torn, true);
  assert.equal(sheet.keptHalf, 'side_b');
  assert.equal(sheet.frontBody, 'Escrito na frente.');
  assert.equal(sheet.backBody, 'Escrito no verso.');

  // Envelope & wax seal lock folding/flipping until explicitly unsealed
  sheet = placePaperInEnvelope(sheet);
  assert.equal(sheet.inEnvelope, true);
  sheet = sealEnvelopeWithWax(sheet, 'bordo');
  assert.equal(sheet.sealed, true);
  assert.equal(sheet.waxColor, 'bordo');
  assert.equal(flipPaperSheet(sheet).activeSide, 'back');

  sheet = unsealEnvelope(sheet);
  assert.equal(sheet.sealed, false);
  assert.equal(sheet.inEnvelope, false);
  assert.equal(sheet.foldLevel, 0);
});

test('§5 Reference #1 (Cup 001): exact prompts, partial writing, legacy migration, reorder & delete', () => {
  const card001 = GOLE_DE_SILENCIO_CARDS['001'];
  assert.deepEqual(card001.prompts, [
    'Eu escondo de mim…',
    'Talvez essa parte tenha tentado proteger…',
  ]);

  let world = createInitialWorldState();
  // Partial writing (only first prompt filled, second left open) is accepted with zero validation barrier
  world = finalizeUltimoGoleWritingPage(world, {
    title: 'A primeira página',
    episodeId: '001',
    promptLabels: card001.prompts,
    promptValues: ['O cansaço de sempre parecer sereno.', ''],
    body: '',
  });
  assert.equal(world.personalNotebook.writings.length, 1);
  assert.equal(world.encounter001.goleDeSilencioNote, 'O cansaço de sempre parecer sereno.');
  assert.ok(world.personalNotebook.completedClosings.includes('001'));

  // Create second free page, reorder up/down, and delete cleanly
  world = createFreeWritingPage(world, 'Segunda nota');
  assert.equal(world.personalNotebook.writings.length, 2);
  const secondId = world.personalNotebook.writings[1].id;
  world = reorderPersonalWritingPage(world, secondId, 'up');
  const sortedAfterUp = [...world.personalNotebook.writings].sort((a, b) => a.order - b.order);
  assert.equal(sortedAfterUp[0].id, secondId);

  world = deletePersonalWritingPage(world, secondId);
  assert.equal(world.personalNotebook.writings.length, 1);

  // Backward-compatible hydration migrates legacy encounter001.goleDeSilencioNote
  const legacyRaw = {
    ...createInitialWorldState(),
    encounter001: {
      ...createInitialWorldState().encounter001,
      goleDeSilencioNote: 'Nota antiga guardada antes da atualização.',
    },
    personalNotebook: undefined,
  };
  const hydrated = hydrateWorldState(legacyRaw);
  assert.equal(hydrated.personalNotebook.writings.length, 1);
  assert.equal(
    hydrated.personalNotebook.writings[0].body,
    'Nota antiga guardada antes da atualização.'
  );
});

test('§5 Reference #2 (Cup 003): personal labeled jar stays strictly separate from authorial Medo jar', () => {
  let world = createInitialWorldState();
  const originalAuthorialChalk = world.encounter003.chalkWord;
  const originalAuthorialStatus = world.narrativeObjects.frasco_medo.status;

  world = savePersonalJar003(world, 'Pressa', 'prateleira', 'Guardado ao lado dos livros.');
  assert.ok(world.personalNotebook.personalJar003);
  assert.equal(world.personalNotebook.personalJar003.label, 'Pressa');
  assert.equal(world.personalNotebook.personalJar003.location, 'prateleira');

  // Authorial Medo jar & chalkboard word are completely untouched
  assert.equal(world.encounter003.chalkWord, originalAuthorialChalk);
  assert.equal(world.narrativeObjects.frasco_medo.status, originalAuthorialStatus);

  // Relocating vestige keeps personalJar003 synced
  world = relocatePersonalVestige(world, 'vestigio_frasco_pessoal_003', 'gaveta');
  assert.equal(world.personalNotebook.personalJar003?.location, 'gaveta');

  // Deleting vestige clears personalJar003 cleanly
  world = deletePersonalVestige(world, 'vestigio_frasco_pessoal_003');
  assert.equal(world.personalNotebook.personalJar003, null);
  assert.equal(world.personalNotebook.vestiges.length, 0);
});

test('§5 Reference #3 (Cup 007): write -> fold -> envelope -> wax seal -> private in export -> optional reopen at Limiar', () => {
  let world = createInitialWorldState();
  let letter = createBlankPaperSheet('Carta da Xícara 007', 1, 0);
  letter = writeOnPaperSheet(letter, {
    frontPromptIndex: 0,
    frontPromptValue: 'A conversa que adiei por meses.',
    frontBody: 'Não preciso abrir hoje, basta saber que existe.',
  });
  letter = foldPaperSheet(letter);
  letter = placePaperInEnvelope(letter);
  letter = sealEnvelopeWithWax(letter, 'ocre');

  world = saveSealedLetter007(world, letter, 'porta');
  assert.ok(world.personalNotebook.sealedLetter007);
  assert.equal(world.personalNotebook.sealedLetter007.paper?.sealed, true);
  assert.equal(world.personalNotebook.sealedLetter007.location, 'porta');
  assert.equal(world.personalNotebook.openedSealedLetterAtLimiar, false);

  // While sealed, text export respects the wax seal and does not expose private contents
  const sealedExport = exportPersonalWritingsAsText(world);
  assert.ok(sealedExport.includes('(Conteúdo permanece lacrado sob cera.)'));
  assert.ok(!sealedExport.includes('Não preciso abrir hoje'));

  // Optional rediscovery & reopening at LimiarView reveals content without gating progression
  world = reopenSealedLetter007AtLimiar(world);
  assert.equal(world.personalNotebook.openedSealedLetterAtLimiar, true);
  assert.equal(world.personalNotebook.sealedLetter007?.paper?.sealed, false);
  const openedExport = exportPersonalWritingsAsText(world);
  assert.ok(openedExport.includes('Não preciso abrir hoje'));
});

test('§5 Cups 005, 006, 008, 009 & 010 domain rules preserve restraint, gating and non-reactive door', () => {
  // 005 Sim & Não cards
  let simNao = createInitialSimNaoComposition();
  simNao = moveSimNaoCard(simNao, 'nao', { x: 140, y: 115 });
  assert.ok(describeSimNaoRelation(simNao).includes('sobrepostos'));
  simNao = moveSimNaoCard(simNao, 'nao', { x: 410, y: 115 });
  assert.ok(describeSimNaoRelation(simNao).includes('distância clara'));

  // 006 Fire vessels
  const fire = createInitialFireComposition();
  assert.equal(fire.vessel, 'aberto');
  assert.ok(describeFireVessel('lanterna').flameSteadiness > describeFireVessel('aberto').flameSteadiness);
  assert.equal(describeFireVessel('redoma_vidro').label, 'Redoma de vidro fosco');

  // 008 Optional personal coffee saved to savedDrinks + vestiges with zero scoring
  let world = createInitialWorldState();
  world = saveCup008PersonalCoffee(world, {
    name: 'Café de chuva baixa',
    roastNote: 'Torra escura',
    sugarScoops: 1,
    temperatureLabel: 'Quente',
    stirred: true,
    tastingReflection: 'Amargo no começo, calmo depois.',
  });
  assert.equal(world.savedDrinks[0].name, 'Café de chuva baixa');
  assert.ok(world.personalNotebook.vestiges.some((v) => v.id === 'vestigio_cafe_008'));

  // 009 Chair placement gated strictly behind silentPourOccurred
  const blocked009 = saveChairPlacement009(world, {
    position: 'junto_mesa',
    secondCupBeforeChair: true,
    dwelledInSilence: true,
  });
  assert.equal(blocked009.allowed, false);
  assert.equal(canOpenUltimoGoleForEpisode(world, '009'), false);

  world = {
    ...world,
    encounter009: {
      ...world.encounter009,
      silentPourOccurred: true,
      stepId: 'm009_silencio_livre',
    },
  };
  assert.equal(canOpenUltimoGoleForEpisode(world, '009'), true);
  const allowed009 = saveChairPlacement009(world, {
    position: 'inclinada_janela',
    secondCupBeforeChair: true,
    dwelledInSilence: true,
  });
  assert.equal(allowed009.allowed, true);
  assert.ok(allowed009.world.personalNotebook.vestiges.some((v) => v.id === 'vestigio_lugar_009'));

  // 010 Door paper saved by 'porta' NEVER alters encounter010 heardEvents or triggers door reaction
  const heardBefore = [...world.encounter010.heardEvents];
  let paper010 = createBlankPaperSheet('Folha da testemunha', 3, 0);
  paper010 = writeOnPaperSheet(paper010, {
    frontPromptIndex: 0,
    frontPromptValue: 'Fiquei em pé ouvindo sem bater de volta.',
  });
  paper010 = foldPaperSheet(paper010);
  world = saveDoorPaper010(world, paper010, 'porta');
  assert.equal(world.personalNotebook.doorPaper010?.location, 'porta');
  assert.deepEqual(world.encounter010.heardEvents, heardBefore);
  assert.ok(world.personalNotebook.doorPaper010?.summary.includes('A porta nada respondeu.'));
});

test('§7 & §8 Silence cards, Ruptura selector, patina traits, JSON export & headless audio foley', () => {
  assert.equal(ULTIMO_GOLE_EPISODES.length, 10);
  for (const ep of ULTIMO_GOLE_EPISODES) {
    const plain = formatSilenceCardPlainText(ep);
    assert.ok(plain.includes(GOLE_DE_SILENCIO_CARDS[ep].closingTitle));
  }

  let world = createInitialWorldState();
  world = toggleSavedSilenceCard(world, '001');
  world = toggleSavedSilenceCard(world, '003');
  assert.deepEqual(world.personalNotebook.savedSilenceCards, ['001', '003']);
  world = toggleSavedSilenceCard(world, '003');
  assert.deepEqual(world.personalNotebook.savedSilenceCards, ['001']);

  world = savePersonalJar003(world, 'Cansaço', 'prateleira');
  const rupturaPool = getRetrievablePersonalCreationsForRuptura(world);
  assert.equal(rupturaPool.personalJar003?.label, 'Cansaço');
  assert.equal(rupturaPool.vestiges.length, 1);

  const traits = getCadernoPersonalityTraits(world);
  assert.equal(traits.hasLabeledVial, true);
  assert.ok(traits.bookmarkRibbons >= 1);

  const exportedJson = JSON.parse(exportPersonalWritingsAsJson(world));
  assert.equal(exportedJson.origem, 'exportacao_local_privada');
  assert.equal(exportedJson.frascoPessoal003.label, 'Cansaço');

  // Headless safety for all 6 new tactile stationery foley sounds
  assert.doesNotThrow(() => {
    cafeAudio.playPaperRustle();
    cafeAudio.playPaperFold();
    cafeAudio.playPaperTear();
    cafeAudio.playPenScratch();
    cafeAudio.playWaxSeal();
    cafeAudio.playNotebookClose();
  });
});
