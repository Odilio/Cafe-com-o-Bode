import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSETS } from './assets';
import { cafeAudio } from './audio';
import { concludeEpisode } from './dramaturgia';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
} from './encounter001';
import { advanceEncounter002 } from './mornings';
import {
  createInitialWorldState,
  hydrateWorldState,
  loadWorldFromSlot,
  saveWorldToSlot,
} from './storage';
import {
  discardUltimoGoleDraft,
  finalizeTextualDraftToWritingPage,
  finalizeUltimoGoleWritingPage,
  getTextualEpisodeDraftForNotebook,
  resolveBookSpreadEpisodeRightSide,
  savePersonalJar003,
  saveSealedLetter007,
  setUltimoGoleDraft,
  upsertPersonalWritingPage,
} from './ultimoGole';
import {
  beginNextVisitFromInterval,
  completeFarewellToInterval,
  departCurrentVisit,
  enterHomeReflection,
  getHomeNextMorningAvailability,
  lingerInHomeReflection,
  resolveHomeReflectionMoment,
  resolveVisitIntervalStage,
  returnToSameVisitFromFarewell,
} from './visitLifecycle';
import {
  computeHomeBookPageTurnFrame,
  HOME_PLATES,
  projectCoverImageRect,
  resolveHomeEpisodeReflection,
} from '../components/HomeReflectionView';
import { PaperSheetState, WorldState } from './types';

function makeSealedPaper(promptValue: string, body: string): PaperSheetState {
  return {
    frontTitle: 'Carta lacrada',
    frontPromptValues: [promptValue],
    frontBody: body,
    backPromptValues: [],
    backBody: '',
    activeSide: 'front',
    strokes: [],
    foldLevel: 2,
    torn: false,
    keptHalf: 'both',
    inEnvelope: true,
    sealed: true,
    waxColor: 'bordo',
    sealBroken: false,
  };
}

function completeMorning001(): WorldState {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  for (let i = 0; i < 30 && !w.dramaturgia.completedEpisodes.includes('001'); i++) {
    const step = getEncounter001Step(w);
    if (step.stepId === 'mov7_olhar_porta' && !w.encounter001.doorDiscovered) {
      w = inspectCellarDoorInEncounter001(w).world;
      continue;
    }
    if (step.choices.length === 0) break;
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  if (!w.dramaturgia.completedEpisodes.includes('001')) {
    w = concludeEpisode(w, '001');
  }
  return w;
}

test('§8.8.1 & §8.8.2: Conclude cup, linger in café, then farewell -> street -> home preserves pendingNextEpisodeId without altering episode count', () => {
  const after001 = completeMorning001();
  assert.equal(after001.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(after001.visit.phase === 'lingering' || after001.visit.phase === 'active', true);

  // Start farewell inside café
  const inFarewell = departCurrentVisit(after001);
  assert.equal(inFarewell.visit.phase, 'departed');
  assert.equal(inFarewell.visit.farewellCompleted, false);
  assert.equal(resolveVisitIntervalStage(inFarewell.visit), 'farewell');
  assert.equal(inFarewell.visit.pendingNextEpisodeId, '002');

  // Player can still choose to stay in the café during farewell (returns to lingering)
  const stayed = returnToSameVisitFromFarewell(inFarewell);
  assert.equal(stayed.visit.phase, 'lingering');
  assert.equal(stayed.visit.intervalStage, undefined);

  // Depart again -> cross into rainy street -> close cup into domestic recollection
  const inStreet = completeFarewellToInterval(departCurrentVisit(stayed));
  assert.equal(inStreet.visit.phase, 'departed');
  assert.equal(inStreet.visit.farewellCompleted, true);
  assert.equal(resolveVisitIntervalStage(inStreet.visit), 'street');
  assert.equal(inStreet.visit.pendingNextEpisodeId, '002');

  const atHome = enterHomeReflection(inStreet);
  assert.equal(atHome.visit.phase, 'departed');
  assert.equal(atHome.visit.farewellCompleted, true);
  assert.equal(resolveVisitIntervalStage(atHome.visit), 'home');
  assert.equal(atHome.visit.pendingNextEpisodeId, '002');
  // Domestic recollection must NOT count as a new cup or alter completedEpisodes/visitNumber
  assert.equal(atHome.visit.visitNumber, after001.visit.visitNumber);
  assert.deepEqual(atHome.dramaturgia.completedEpisodes, after001.dramaturgia.completedEpisodes);
});

test('§8.8.3: Revisit & edit completed cup notes and drawings at home using existing personalNotebook.writings without duplication or unsealing letters', () => {
  let w = completeMorning001();
  w = upsertPersonalWritingPage(w, {
    id: 'writing_001',
    episodeId: '001',
    title: 'Notas da Xícara 001',
    body: 'O vapor desenhava uma escada lenta.',
    strokes: [
      {
        id: 'stroke-1',
        color: '#2b1b0f',
        width: 2,
        points: [
          { x: 10, y: 10 },
          { x: 40, y: 35 },
        ],
      },
    ],
  });
  w = saveSealedLetter007(w, makeSealedPaper('Segredo que fica no café', 'Carta lacrada'), 'gaveta');

  const atHome = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)));
  const beforeCount = atHome.personalNotebook.writings.length;

  // Edit existing 001 page at home (must update in place, never duplicate)
  const editedAtHome = upsertPersonalWritingPage(atHome, {
    id: 'writing_001',
    episodeId: '001',
    title: 'Notas da Xícara 001',
    body: 'O vapor desenhava uma escada lenta. Revisto em casa sob a luminária.',
    strokes: atHome.personalNotebook.writings[0].strokes,
  });

  assert.equal(editedAtHome.personalNotebook.writings.length, beforeCount);
  const page001 = editedAtHome.personalNotebook.writings.find((p) => p.episodeId === '001');
  assert.ok(page001);
  assert.match(page001.body, /Revisto em casa sob a luminária/);
  assert.equal(page001.strokes?.length, 1);

  // Sealed letter 007 MUST remain sealed and untouched in café drawer
  const letter007 = editedAtHome.personalNotebook.vestiges.find(
    (v) => v.kind === 'carta_lacrada_007'
  );
  assert.ok(letter007);
  assert.equal(letter007.paper?.sealed, true);
  assert.equal(letter007.location, 'gaveta');
});

test('§8.8.4: Save & reload while at home restores exact domestic stage with notes preserved, and legacy saves hydrate safely', () => {
  const memoryStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memoryStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStore.set(k, v);
    },
    removeItem: (k: string) => {
      memoryStore.delete(k);
    },
  };

  let w = completeMorning001();
  w = upsertPersonalWritingPage(w, {
    id: 'writing_001',
    episodeId: '001',
    title: 'Lembrança da primeira manhã',
    body: 'Anotado à mesa de casa.',
  });
  const atHome = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)));

  const saved = saveWorldToSlot('slot_1', atHome, {
    label: 'Recolhimento após 001',
    storage: mockStorage,
  });
  assert.equal(saved.ok, true);

  const loaded = loadWorldFromSlot('slot_1', mockStorage);
  assert.equal(loaded.ok, true);
  assert.ok(loaded.state);
  assert.equal(loaded.state.visit.phase, 'departed');
  assert.equal(loaded.state.visit.farewellCompleted, true);
  assert.equal(resolveVisitIntervalStage(loaded.state.visit), 'home');
  assert.equal(loaded.state.visit.pendingNextEpisodeId, '002');
  assert.equal(loaded.state.dramaturgia.activeEpisodeId, '001');
  assert.equal(
    loaded.state.personalNotebook.writings.find((p) => p.episodeId === '001')?.body,
    'Anotado à mesa de casa.'
  );

  // Backward compatibility: legacy save already in departed+farewellCompleted without intervalStage
  const legacyDeparted = JSON.parse(JSON.stringify(atHome)) as WorldState;
  delete legacyDeparted.visit.intervalStage;
  const hydratedLegacyStreet = hydrateWorldState(legacyDeparted);
  assert.equal(resolveVisitIntervalStage(hydratedLegacyStreet.visit), 'street');
  assert.equal(hydratedLegacyStreet.visit.pendingNextEpisodeId, '002');

  const legacyFarewell = JSON.parse(JSON.stringify(departCurrentVisit(w))) as WorldState;
  delete legacyFarewell.visit.intervalStage;
  const hydratedLegacyFarewell = hydrateWorldState(legacyFarewell);
  assert.equal(resolveVisitIntervalStage(hydratedLegacyFarewell.visit), 'farewell');
});

test('§8.8.5 & §8.8.7: Advance to next morning from home without writing anything, preserving café-stored jars & letters intact', () => {
  let w = completeMorning001();
  // Store personal jar & sealed letter in café spaces
  w = savePersonalJar003(w, 'Chuva de inverno', 'prateleira', 'Guardado na prateleira da cafeteria');
  w = saveSealedLetter007(w, makeSealedPaper('Silêncio', 'Lacrada na gaveta'), 'gaveta');
  assert.equal(w.personalNotebook.writings.length, 0);

  const atHome = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)));
  const availability = getHomeNextMorningAvailability(atHome);
  assert.equal(availability.available, true);
  assert.equal(availability.nextEpisodeId, '002');

  // Advance directly to morning 002 without ever writing a note
  const morning002 = beginNextVisitFromInterval(atHome);
  assert.equal(morning002.dramaturgia.activeEpisodeId, '002');
  assert.equal(morning002.visit.phase, 'active');
  assert.equal(morning002.visit.episodeId, '002');
  assert.equal(morning002.visit.intervalStage, undefined);
  assert.equal(morning002.visit.visitNumber, atHome.visit.visitNumber + 1);

  // Café-stored jar & sealed letter remain preserved in their café storage locations
  const jar = morning002.personalNotebook.vestiges.find((v) => v.kind === 'frasco_003');
  const letter = morning002.personalNotebook.vestiges.find((v) => v.kind === 'carta_lacrada_007');
  assert.equal(jar?.location, 'prateleira');
  assert.equal(jar?.jarLabel, 'Chuva de inverno');
  assert.equal(letter?.location, 'gaveta');
  assert.equal(letter?.paper?.sealed, true);
});

test('§8.8.8: Home recollection blocks advancement cleanly with discreet message when next episode is unimplemented or unavailable', () => {
  // Case A: After Ruptura I, next episode in EPISODE_ORDER is '018' (Portal II — reference_only / unimplemented)
  let wPortal1End = completeMorning001();
  wPortal1End = {
    ...wPortal1End,
    dramaturgia: {
      ...wPortal1End.dramaturgia,
      activeEpisodeId: 'ruptura_1',
      completedEpisodes: [
        '001', '002', '003', '004', '005', '006', '007', '008', '009', '010',
        '011', '012', '013', '014', '015', '016', '017', 'ruptura_1',
      ],
      sceneRuntime: {
        ...wPortal1End.dramaturgia.sceneRuntime,
        episodeOutcomes: {
          ...wPortal1End.dramaturgia.sceneRuntime.episodeOutcomes,
          ruptura_1: 'realized',
        },
      },
    },
    visit: {
      visitNumber: 18,
      episodeId: 'ruptura_1',
      phase: 'departed',
      lingeredAfterConclusion: true,
      pendingNextEpisodeId: '018',
      farewellCompleted: true,
      intervalStage: 'home',
    },
  };

  const avail018 = getHomeNextMorningAvailability(wPortal1End);
  assert.equal(avail018.available, false);
  assert.ok(avail018.unavailableNotice && avail018.unavailableNotice.length > 10);

  const blocked018 = beginNextVisitFromInterval(wPortal1End);
  assert.equal(blocked018, wPortal1End);
  assert.equal(resolveVisitIntervalStage(blocked018.visit), 'home');

  // Case B: pendingNextEpisodeId is null (end of sequence)
  const wNoNext: WorldState = {
    ...wPortal1End,
    visit: {
      ...wPortal1End.visit,
      pendingNextEpisodeId: null,
    },
  };
  const availNone = getHomeNextMorningAvailability(wNoNext);
  assert.equal(availNone.available, false);
  assert.ok(availNone.unavailableNotice);
  assert.equal(beginNextVisitFromInterval(wNoNext), wNoNext);
});

test('§8.3 & §8.6: Domestic assets are registered and home acoustic environment works safely headless', () => {
  assert.equal(ASSETS.casaMesaLuminaria, '/assets/runtime/casa/casa_mesa_luminaria.jpg');
  assert.equal(ASSETS.casaJanelaNoite, '/assets/runtime/casa/casa_janela_noite.jpg');
  assert.equal(ASSETS.casaMadrugadaMesa, '/assets/runtime/casa/casa_madrugada_mesa.jpg');

  cafeAudio.setAcousticEnvironment('home');
  assert.equal(cafeAudio.getAcousticEnvironment(), 'home');
  cafeAudio.playHomeArrival();
  assert.equal(cafeAudio.getAcousticEnvironment(), 'home');
});

test('§1: Ordinary notebook editing preserves O Último Gole drafts; explicit continuation incorporates Cup 001 & paper strokes without converting material drafts', () => {
  let w = completeMorning001();
  // Save a Cup 001 draft with both prompts and body
  w = setUltimoGoleDraft(w, '001', {
    prompt001A: 'Cheguei cansado da rua',
    prompt001B: 'Quero ouvir o silêncio do porão',
    body001: 'Rascunho ainda aberto da primeira xícara.',
  });

  // Also save a Cup 002 paper draft with strokes and a Cup 003 material jar draft
  const stroke002 = {
    id: 'stroke-draft-002',
    color: '#2b1b0f',
    width: 2,
    points: [
      { x: 12, y: 18 },
      { x: 48, y: 52 },
    ],
  };
  w = setUltimoGoleDraft(w, '002', {
    paper002: {
      frontTitle: 'Rosto de chuva',
      frontPromptValues: ['Algo que guardei'],
      frontBody: 'Traços da segunda manhã',
      backPromptValues: [],
      backBody: '',
      activeSide: 'front',
      strokes: [stroke002],
      foldLevel: 0,
      torn: false,
      keptHalf: 'both',
      inEnvelope: false,
      sealed: false,
      waxColor: 'bordo',
      sealBroken: false,
    },
  });
  w = setUltimoGoleDraft(w, '003', {
    jarLabel003: 'Neblina no vidro',
    jarNote003: 'Guardado na prateleira',
    jarLoc003: 'prateleira',
  });

  const atHome = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)));

  // Creating an empty page or editing an ordinary page MUST NOT delete draft or mark closing completed
  const withEmptyPage = upsertPersonalWritingPage(atHome, {
    id: 'ultimo_gole_writing_001',
    episodeId: '001',
    title: 'Notas da Xícara 001',
    body: '',
  });
  assert.ok(withEmptyPage.personalNotebook.draftsByEpisode?.['001']);
  assert.equal(withEmptyPage.personalNotebook.completedClosings.includes('001'), false);

  const withOrdinaryEdit = upsertPersonalWritingPage(withEmptyPage, {
    id: 'ultimo_gole_writing_001',
    episodeId: '001',
    title: 'Notas da Xícara 001',
    body: 'Primeira frase escrita em casa.',
  });
  assert.ok(withOrdinaryEdit.personalNotebook.draftsByEpisode?.['001']);
  assert.equal(withOrdinaryEdit.personalNotebook.completedClosings.includes('001'), false);

  // Material drafts (e.g. 003 jar) must NEVER be converted into textual notebook drafts
  assert.equal(getTextualEpisodeDraftForNotebook(withOrdinaryEdit, '003'), null);

  // Cup 001 textual preview exposes prompt001A, prompt001B, and body001
  const preview001 = getTextualEpisodeDraftForNotebook(withOrdinaryEdit, '001');
  assert.ok(preview001);
  assert.deepEqual(preview001.promptValues, [
    'Cheguei cansado da rua',
    'Quero ouvir o silêncio do porão',
  ]);
  assert.equal(preview001.body, 'Rascunho ainda aberto da primeira xícara.');

  // Explicit continuation incorporates draft into existing page without duplicating, removes draft, and marks closing
  const continued001 = finalizeTextualDraftToWritingPage(withOrdinaryEdit, '001');
  assert.equal(continued001.pageId, 'ultimo_gole_writing_001');
  assert.equal(
    continued001.world.personalNotebook.writings.filter((p) => p.episodeId === '001').length,
    1
  );
  const mergedPage001 = continued001.world.personalNotebook.writings.find(
    (p) => p.episodeId === '001'
  );
  assert.ok(mergedPage001);
  assert.match(mergedPage001.body, /Primeira frase escrita em casa/);
  assert.match(mergedPage001.body, /Rascunho ainda aberto da primeira xícara/);
  assert.deepEqual(mergedPage001.promptValues, [
    'Cheguei cansado da rua',
    'Quero ouvir o silêncio do porão',
  ]);
  assert.equal(continued001.world.personalNotebook.draftsByEpisode?.['001'], undefined);
  assert.equal(continued001.world.personalNotebook.completedClosings.includes('001'), true);

  // Cup 002 paper draft continuation preserves strokes
  const continued002 = finalizeTextualDraftToWritingPage(continued001.world, '002');
  const page002 = continued002.world.personalNotebook.writings.find((p) => p.episodeId === '002');
  assert.ok(page002);
  assert.equal(page002.strokes?.length, 1);
  assert.equal(page002.strokes?.[0].id, 'stroke-draft-002');
  assert.equal(continued002.world.personalNotebook.draftsByEpisode?.['002'], undefined);

  // Explicit discard removes draft without marking closing
  const withDraft005 = setUltimoGoleDraft(continued002.world, '005', {
    simNao005: {
      simPos: { x: 25, y: 50 },
      naoPos: { x: 75, y: 50 },
      topCard: 'sim',
      phrase: 'Talvez amanhã',
    },
  });
  const afterDiscard = discardUltimoGoleDraft(withDraft005, '005');
  assert.equal(afterDiscard.personalNotebook.draftsByEpisode?.['005'], undefined);
  assert.equal(afterDiscard.personalNotebook.completedClosings.includes('005'), false);

  // Explicit finalizeUltimoGoleWritingPage records closing
  const explicitFinal = finalizeUltimoGoleWritingPage(afterDiscard, {
    episodeId: '005',
    title: 'Entre o Sim e o Não',
    body: 'Feito no momento certo.',
  });
  assert.equal(explicitFinal.personalNotebook.completedClosings.includes('005'), true);
});

test('§2: Sealed Cup 007 letter never exposes text or strokes in café or home spreads; domestic mode hides café-stored vestige contents', () => {
  const secretStroke = {
    id: 'secret-stroke-007',
    color: '#2b1b0f',
    width: 2,
    points: [
      { x: 5, y: 5 },
      { x: 60, y: 60 },
    ],
  };
  const sealedPaper: PaperSheetState = {
    ...makeSealedPaper('Segredo selado sob cera', 'Texto confidencial da carta 007'),
    strokes: [secretStroke],
  };
  let w = completeMorning001();
  w = saveSealedLetter007(w, sealedPaper, 'gaveta');
  w = savePersonalJar003(w, 'Chuva antiga', 'prateleira', 'Nota no rótulo do frasco');

  const sealedVestige = w.personalNotebook.vestiges.find((v) => v.kind === 'carta_lacrada_007');
  assert.ok(sealedVestige);

  // In café mode, sealed letter STILL hides text and strokes
  const cafeSealedSpread = resolveBookSpreadEpisodeRightSide({
    episodeTitle: 'Xícara 007',
    vestige: sealedVestige,
    domesticMode: false,
  });
  assert.equal(cafeSealedSpread.rightStrokes, undefined);
  assert.equal(cafeSealedSpread.rightBody.includes('Texto confidencial'), false);
  assert.equal(cafeSealedSpread.rightBody.includes('Segredo selado'), false);

  // In domestic mode, sealed letter ALSO hides text and strokes
  const homeSealedSpread = resolveBookSpreadEpisodeRightSide({
    episodeTitle: 'Xícara 007',
    vestige: sealedVestige,
    domesticMode: true,
  });
  assert.equal(homeSealedSpread.rightStrokes, undefined);
  assert.equal(homeSealedSpread.rightBody.includes('Texto confidencial'), false);

  // Even an UNSEALED café-stored letter or jar in domestic mode must not expose its café paper text/strokes
  const unsealedCafeLetter = {
    ...sealedVestige,
    paper: { ...sealedPaper, sealed: false, sealBroken: true },
  };
  const homeUnsealedSpread = resolveBookSpreadEpisodeRightSide({
    episodeTitle: 'Xícara 007',
    vestige: unsealedCafeLetter,
    domesticMode: true,
  });
  assert.equal(homeUnsealedSpread.rightStrokes, undefined);
  assert.equal(homeUnsealedSpread.rightBody.includes('Texto confidencial'), false);

  const jarVestige = w.personalNotebook.vestiges.find((v) => v.kind === 'frasco_003');
  assert.ok(jarVestige);
  const homeJarSpread = resolveBookSpreadEpisodeRightSide({
    episodeTitle: 'Xícara 003',
    vestige: jarVestige,
    domesticMode: true,
  });
  assert.equal(homeJarSpread.rightLabel, 'Lembrança da cafeteria');
  assert.equal(homeJarSpread.rightStrokes, undefined);
});

test('§3: Linear domestic night progression persists homeMoment without modulo cycling', () => {
  const memoryStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memoryStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStore.set(k, v);
    },
    removeItem: (k: string) => {
      memoryStore.delete(k);
    },
  };

  const atHome = enterHomeReflection(
    completeFarewellToInterval(departCurrentVisit(completeMorning001()))
  );
  assert.equal(resolveHomeReflectionMoment(atHome.visit), 'mesa_luminaria');

  // First "Ficar um pouco mais": lamp -> night window
  const atWindow = lingerInHomeReflection(atHome);
  assert.equal(atWindow.visit.homeMoment, 'janela_noite');
  assert.equal(resolveHomeReflectionMoment(atWindow.visit), 'janela_noite');

  // Repeated lingering stays at window indefinitely (never wraps back to mesa_luminaria or jumps to madrugada_mesa)
  const stillAtWindow = lingerInHomeReflection(lingerInHomeReflection(atWindow));
  assert.equal(stillAtWindow.visit.homeMoment, 'janela_noite');
  assert.equal(resolveHomeReflectionMoment(stillAtWindow.visit), 'janela_noite');

  // Save & reload preserves homeMoment === 'janela_noite'
  saveWorldToSlot('slot_night', stillAtWindow, { label: 'Noite à janela', storage: mockStorage });
  const reloaded = loadWorldFromSlot('slot_night', mockStorage);
  assert.equal(reloaded.ok, true);
  assert.equal(reloaded.state?.visit.homeMoment, 'janela_noite');
  assert.equal(resolveHomeReflectionMoment(reloaded.state!.visit), 'janela_noite');

  // Advancing to next morning clears homeMoment
  const nextMorning = beginNextVisitFromInterval(reloaded.state!);
  assert.equal(nextMorning.visit.homeMoment, undefined);
});

test('§4: Visit lifecycle enforces farewell -> street -> home -> next morning sequence and rejects mismatched episodes', () => {
  const after001 = completeMorning001();

  // Cannot complete farewell before departing
  assert.equal(completeFarewellToInterval(after001), after001);

  const inFarewell = departCurrentVisit(after001);
  // Cannot jump directly from farewell into home without crossing street
  assert.equal(enterHomeReflection(inFarewell), inFarewell);

  const inStreet = completeFarewellToInterval(inFarewell);
  // For consolidated morning 001 -> 002, cannot skip home directly from street
  assert.equal(beginNextVisitFromInterval(inStreet), inStreet);

  const atHome = enterHomeReflection(inStreet);
  // completeFarewellToInterval must NOT regress home back to street
  assert.equal(completeFarewellToInterval(atHome), atHome);
  assert.equal(resolveVisitIntervalStage(atHome.visit), 'home');

  // Mismatched pendingNextEpisodeId (e.g. '014' while after '001') is blocked
  const mismatched: WorldState = {
    ...atHome,
    visit: {
      ...atHome.visit,
      pendingNextEpisodeId: '014',
    },
  };
  const availMismatch = getHomeNextMorningAvailability(mismatched);
  assert.equal(availMismatch.available, false);
  assert.equal(beginNextVisitFromInterval(mismatched), mismatched);
});

test('§5: projectCoverImageRect aligns all 3 home notebook hotspots accurately across 16:9, desktop, and portrait viewports', () => {
  const desktopViewports = [
    { w: 1920, h: 1080 },
    { w: 1440, h: 900 },
    { w: 1280, h: 720 },
  ];

  assert.equal(HOME_PLATES.length, 3);
  for (const plate of HOME_PLATES) {
    for (const vp of desktopViewports) {
      const box = projectCoverImageRect(plate.notebookRect, vp.w, vp.h, 16 / 9);
      assert.ok(box.width > 40, `${plate.id} width too small at ${vp.w}x${vp.h}`);
      assert.ok(box.height > 30, `${plate.id} height too small at ${vp.w}x${vp.h}`);
      const centerX = box.left + box.width / 2;
      const centerY = box.top + box.height / 2;
      assert.ok(
        centerX >= 0 && centerX <= vp.w,
        `${plate.id} hotspot centerX ${centerX} outside [0, ${vp.w}]`
      );
      assert.ok(
        centerY >= 0 && centerY <= vp.h,
        `${plate.id} hotspot centerY ${centerY} outside [0, ${vp.h}]`
      );
    }

    // Portrait mobile (390x844): verify exact object-cover mathematical projection
    const portraitBox = projectCoverImageRect(plate.notebookRect, 390, 844, 16 / 9);
    const expectedRenderW = 844 * (16 / 9);
    const expectedOffsetX = (390 - expectedRenderW) / 2;
    assert.ok(
      Math.abs(portraitBox.left - (expectedOffsetX + plate.notebookRect.x * expectedRenderW)) < 0.01
    );
    assert.ok(Math.abs(portraitBox.top - plate.notebookRect.y * 844) < 0.01);
  }
});

test('§11 Continuity: Notes written at home after Cup 001 remain preserved when reaching home after Cup 002', () => {
  let w = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(completeMorning001())));
  w = upsertPersonalWritingPage(w, {
    id: 'ultimo_gole_writing_001',
    episodeId: '001',
    title: 'Notas da Xícara 001',
    body: 'Lembrança firme da primeira manhã.',
  });

  // Advance to Cup 002, play Morning 002 to legitimate closure, then depart -> street -> home
  w = beginNextVisitFromInterval(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'perguntar_mascara_luz_002').world;
  w = advanceEncounter002(w, 'erguer_pano_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;
  w = advanceEncounter002(w, 'retirar_pano_002').world;
  w = advanceEncounter002(w, 'observar_contraste_002').world;
  w = advanceEncounter002(w, 'permanecer_manha_002').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), true);

  w = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)));

  assert.equal(resolveVisitIntervalStage(w.visit), 'home');
  assert.equal(w.visit.pendingNextEpisodeId, '003');
  assert.equal(resolveHomeReflectionMoment(w.visit), 'mesa_luminaria');

  // Add Cup 002 note at home
  w = upsertPersonalWritingPage(w, {
    id: 'ultimo_gole_writing_002',
    episodeId: '002',
    title: 'Notas da Xícara 002',
    body: 'Segunda manhã guardada no caderno.',
  });

  assert.equal(
    w.personalNotebook.writings.find((p) => p.episodeId === '001')?.body,
    'Lembrança firme da primeira manhã.'
  );
  assert.equal(
    w.personalNotebook.writings.find((p) => p.episodeId === '002')?.body,
    'Segunda manhã guardada no caderno.'
  );
});

test('Finalização Portal I: HomeReflectionView differentiates domestic passages & atmosphere across completed mornings', () => {
  const episodes = [
    '001', '002', '003', '004', '005', '006', '007', '008', '009', '010',
    '011', '012', '013', '014', '015', '016', '017', 'ruptura_1',
  ] as const;

  const eveningPassages = new Set<string>();
  const nightPassages = new Set<string>();
  const firstThoughts = new Set<string>();
  const windowObservations = new Set<string>();
  const deskEchoes = new Set<string>();
  for (const ep of episodes) {
    const evening = resolveHomeEpisodeReflection(ep, 'mesa_luminaria');
    const night = resolveHomeEpisodeReflection(ep, 'janela_noite');
    const dawn = resolveHomeEpisodeReflection(ep, 'madrugada_mesa');
    assert.ok(evening.passage.length > 20, `${ep} evening passage missing`);
    assert.ok(night.passage.length > 20, `${ep} night passage missing`);
    assert.ok(dawn.passage.length > 20, `${ep} dawn passage missing`);
    assert.notEqual(evening.passage, night.passage);
    assert.equal(evening.specificThoughts.length, 3, `${ep} must provide 3 cup-specific thoughts`);
    assert.equal(
      new Set(evening.specificThoughts).size,
      3,
      `${ep} specificThoughts must be 3 distinct reflections`
    );
    assert.ok(evening.windowObservation.length > 20, `${ep} windowObservation missing`);
    assert.ok(evening.deskEcho.length > 20, `${ep} deskEcho missing`);
    assert.match(evening.lampGlowRgb, /^\d{1,3},\s*\d{1,3},\s*\d{1,3}$/);
    eveningPassages.add(evening.passage);
    nightPassages.add(night.passage);
    firstThoughts.add(evening.specificThoughts[0]);
    windowObservations.add(evening.windowObservation);
    deskEchoes.add(evening.deskEcho);
  }
  assert.equal(eveningPassages.size, episodes.length, 'Every Portal I morning must have a distinct domestic passage');
  assert.equal(nightPassages.size, episodes.length, 'Every Portal I morning must have a distinct night passage');
  assert.equal(firstThoughts.size, episodes.length, 'Every Portal I morning must have a distinct cup-specific thought');
  assert.equal(windowObservations.size, episodes.length, 'Every Portal I morning must have a distinct window observation');
  assert.equal(deskEchoes.size, episodes.length, 'Every Portal I morning must have a distinct desk echo');

  // Verify lamp and window hotspots project inside desktop viewports on all 3 plates
  for (const plate of HOME_PLATES) {
    const lampBox = projectCoverImageRect(plate.lampRect, 1440, 900, 16 / 9);
    const windowBox = projectCoverImageRect(plate.windowRect, 1440, 900, 16 / 9);
    assert.ok(lampBox.width > 50 && lampBox.height > 80, `${plate.id} lamp hotspot too small`);
    assert.ok(windowBox.width > 80 && windowBox.height > 120, `${plate.id} window hotspot too small`);
  }
});

test('Home scene: autonomous book page-turning physics, seated book geometry, and window rain specs', () => {
  // Out-of-bounds progress returns inactive frame
  assert.equal(computeHomeBookPageTurnFrame(0).active, false);
  assert.equal(computeHomeBookPageTurnFrame(1).active, false);
  assert.equal(computeHomeBookPageTurnFrame(-0.2).active, false);

  // Mid-turn peaks arch & under-page cast shadow cleanly
  const start = computeHomeBookPageTurnFrame(0.05);
  const mid = computeHomeBookPageTurnFrame(0.5);
  const late = computeHomeBookPageTurnFrame(0.95);

  assert.equal(start.active, true);
  assert.ok(start.envelope > 0 && start.envelope < 0.6, `Expected soft fade-in envelope, got ${start.envelope}`);
  assert.equal(mid.sweep, 0.5);
  assert.equal(mid.arch, 1);
  assert.equal(mid.envelope, 1);
  assert.ok(mid.shadowAlpha > 0.3, `Expected visible under-leaf cast shadow at peak, got ${mid.shadowAlpha}`);
  assert.ok(late.sweep > 0.98 && late.envelope < 0.5, `Expected smooth settle fade-out, got ${late.envelope}`);

  // Seated domestic plates carry calibrated book geometry and crisp RGB rain layers
  const deskPlate = HOME_PLATES.find((p) => p.id === 'mesa_luminaria')!;
  const windowPlate = HOME_PLATES.find((p) => p.id === 'janela_noite')!;
  const dawnPlate = HOME_PLATES.find((p) => p.id === 'madrugada_mesa')!;

  assert.ok(deskPlate.bookGeometry !== null, 'mesa_luminaria must define book geometry for page turning');
  assert.ok(windowPlate.bookGeometry !== null, 'janela_noite must define book geometry for page turning');
  assert.equal(dawnPlate.bookGeometry, null, 'madrugada_mesa has no seated reader turning pages');

  for (const plate of HOME_PLATES) {
    assert.match(plate.rainRgb, /^\d{1,3},\s*\d{1,3},\s*\d{1,3}$/);
    assert.ok(plate.rainDensity >= 40, `${plate.id} rainDensity should be clearly visible`);
  }

  // Headless home rain audio & page turn foley remain safe
  cafeAudio.setAcousticEnvironment('home');
  assert.equal(cafeAudio.getAcousticEnvironment(), 'home');
  cafeAudio.playPaperRustle();
});

test('Home scene: domestic specificThoughts stay grounded in observed morning details without invented biography', () => {
  const episodes = [
    '001', '002', '003', '004', '005', '006', '007', '008', '009', '010',
    '011', '012', '013', '014', '015', '016', '017', 'ruptura_1',
  ] as const;
  const disallowedBiographyPatterns = [
    /Fui educado/i,
    /Quantas colheres já girei na vida/i,
    /O que está lascado em mim/i,
    /Sempre achei que pôr limite/i,
    /Sinto o ar ficar mais denso antes do espelho/i,
  ];
  for (const ep of episodes) {
    const ref = resolveHomeEpisodeReflection(ep, 'mesa_luminaria');
    for (const thought of ref.specificThoughts) {
      for (const pat of disallowedBiographyPatterns) {
        assert.equal(pat.test(thought), false, `Episode ${ep} thought matched disallowed pattern ${pat}: ${thought}`);
      }
    }
  }
});
