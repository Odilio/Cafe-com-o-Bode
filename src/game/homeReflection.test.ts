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
import {
  createInitialWorldState,
  hydrateWorldState,
  loadWorldFromSlot,
  saveWorldToSlot,
} from './storage';
import {
  savePersonalJar003,
  saveSealedLetter007,
  upsertPersonalWritingPage,
} from './ultimoGole';
import {
  beginNextVisitFromInterval,
  completeFarewellToInterval,
  departCurrentVisit,
  enterHomeReflection,
  getHomeNextMorningAvailability,
  resolveVisitIntervalStage,
  returnToSameVisitFromFarewell,
} from './visitLifecycle';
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
  // Case A: After Cup 010, next episode in EPISODE_ORDER is '011' (reference_only / unimplemented)
  let w010 = completeMorning001();
  w010 = {
    ...w010,
    dramaturgia: {
      ...w010.dramaturgia,
      activeEpisodeId: '010',
      completedEpisodes: ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010'],
      sceneRuntime: {
        ...w010.dramaturgia.sceneRuntime,
        episodeOutcomes: {
          ...w010.dramaturgia.sceneRuntime.episodeOutcomes,
          '010': 'realized',
        },
      },
    },
    visit: {
      visitNumber: 10,
      episodeId: '010',
      phase: 'departed',
      lingeredAfterConclusion: true,
      pendingNextEpisodeId: '011',
      farewellCompleted: true,
      intervalStage: 'home',
    },
  };

  const avail010 = getHomeNextMorningAvailability(w010);
  assert.equal(avail010.available, false);
  assert.ok(avail010.unavailableNotice && avail010.unavailableNotice.length > 10);

  const blocked010 = beginNextVisitFromInterval(w010);
  assert.equal(blocked010, w010);
  assert.equal(resolveVisitIntervalStage(blocked010.visit), 'home');

  // Case B: pendingNextEpisodeId is null (end of sequence)
  const wNoNext: WorldState = {
    ...w010,
    visit: {
      ...w010.visit,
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
