import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEpisodeAction,
  enterEpisode,
  EPISODE_ORDER,
  EPISODES,
  getEpisode,
  getNextEpisodeId,
  getThermometerTempC,
  HOUSE_RULES_019,
  isEpisodeSatisfiedByWorld,
  PORTALS,
  RUPTURA1_OBJECTS,
} from './dramaturgia';
import {
  advanceContemplativeScene,
  beginContemplativeScene,
  compareReflectionsInScene002,
  completeArrivalFromRain,
  discoverCellarDoorInScene001,
  filterGlareInScene002,
  getContemplativeBeats,
  inspectSpoonInScene002,
  labelMedoJarInScene003,
  observeSteamStairsInScene001,
  openApothecaryJarInScene003,
  receiveFirstCoffeeFromBode,
} from './scenes';
import { createCoffeeDrink, evaluateTableSimulation } from './simulation';
import { createInitialWorldState } from './storage';

test('Livro I — Nigredo covers 3 Portais, 36 Xícaras and 2 Rupturas in exact canonical order', () => {
  assert.equal(PORTALS.length, 3);
  assert.equal(EPISODES.length, 38);
  assert.equal(EPISODE_ORDER.length, 38);
  assert.equal(EPISODE_ORDER[0], '001');
  assert.equal(EPISODE_ORDER[16], '017');
  assert.equal(EPISODE_ORDER[17], 'ruptura_1');
  assert.equal(EPISODE_ORDER[18], '018');
  assert.equal(EPISODE_ORDER[34], '034');
  assert.equal(EPISODE_ORDER[35], 'ruptura_2');
  assert.equal(EPISODE_ORDER[36], '035');
  assert.equal(EPISODE_ORDER[37], '036');
  assert.equal(getNextEpisodeId('017'), 'ruptura_1');
  assert.equal(getNextEpisodeId('ruptura_1'), '018');
  assert.equal(getNextEpisodeId('034'), 'ruptura_2');
  assert.equal(getNextEpisodeId('ruptura_2'), '035');
  assert.equal(getNextEpisodeId('036'), null);
});

test('Canonical quotes and seals match the Dramaturgia Jogável script', () => {
  assert.equal(
    getEpisode('001').originalQuote,
    'Sou aquilo que você aprendeu a temer antes de conhecer.'
  );
  assert.equal(
    getEpisode('ruptura_1').seal,
    'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.'
  );
  assert.equal(
    getEpisode('019').originalQuote,
    'Toda regra que não pode ser revista talvez já tenha deixado de servir à vida.'
  );
  assert.equal(
    getEpisode('ruptura_2').seal,
    'Não é a sala que desaba quando a mesa muda. É o rei pequeno que morava na sua planta baixa.'
  );
  assert.equal(getEpisode('035').originalQuote, 'Pressentimento não é ordem.');
  assert.equal(getEpisode('036').originalQuote, 'Você confundiu prova com permissão.');
});

test('Episodes 003, 018, 020 and 022 NEVER auto-complete from prior state or unrelated actions', () => {
  let w = createInitialWorldState();
  // Pre-populate historical coffee drink and extended cloth
  w = {
    ...w,
    savedDrinks: [
      createCoffeeDrink({
        grain: 'meia_noite',
        aroma: 'cardamomo',
        method: 'bule_cobre',
        customName: 'Café Prévio',
      }),
    ],
    tableObjects: {
      ...w.tableObjects,
      pano: { ...w.tableObjects.pano, active: true },
    },
  };

  // 003 must NOT auto-complete just because a prior drink exists
  const w003 = enterEpisode(w, '003');
  assert.equal(
    isEpisodeSatisfiedByWorld('003', w003, evaluateTableSimulation(w003.tableObjects)),
    false
  );

  // 018 must NOT auto-complete on entry from default spoon angle
  const w018 = enterEpisode(w, '018');
  assert.equal(
    isEpisodeSatisfiedByWorld('018', w018, evaluateTableSimulation(w018.tableObjects)),
    false
  );
  // Rotating spoon during 018 satisfies it
  const w018Rotated = {
    ...w018,
    tableObjects: {
      ...w018.tableObjects,
      colher: { ...w018.tableObjects.colher, angle: 40 },
    },
  };
  assert.equal(
    isEpisodeSatisfiedByWorld('018', w018Rotated, evaluateTableSimulation(w018Rotated.tableObjects)),
    true
  );

  // 020 must NOT auto-complete from prior savedDrinks
  const w020 = enterEpisode(w, '020');
  assert.equal(
    isEpisodeSatisfiedByWorld('020', w020, evaluateTableSimulation(w020.tableObjects)),
    false
  );
  // Brewing a new drink during 020 satisfies it
  const w020Brewed = {
    ...w020,
    dramaturgia: {
      ...w020.dramaturgia,
      sceneRuntime: { ...w020.dramaturgia.sceneRuntime, brewedInActiveScene: true },
    },
  };
  assert.equal(
    isEpisodeSatisfiedByWorld('020', w020Brewed, evaluateTableSimulation(w020Brewed.tableObjects)),
    true
  );

  // 022 must NOT auto-complete on entry even if cloth was active previously
  const w022 = enterEpisode(w, '022');
  assert.equal(
    isEpisodeSatisfiedByWorld('022', w022, evaluateTableSimulation(w022.tableObjects)),
    false
  );
});

test('Deep lived progression of Xícaras 001, 002, and 003 marks outcomes as realized and persists vestiges', () => {
  // 001 — Rainy street -> Bode coffee -> Steam stairs -> Cellar door discovered
  let w = createInitialWorldState();
  w = completeArrivalFromRain(w);
  assert.equal(w.dramaturgia.sceneRuntime.arrivedFromRain, true);
  w = receiveFirstCoffeeFromBode(w);
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), false);
  w = observeSteamStairsInScene001(w);
  assert.equal(w.dramaturgia.sceneRuntime.scene001SteamStairsObserved, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), false);
  w = discoverCellarDoorInScene001(w);
  assert.equal(w.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'realized');

  // 002 — Harsh glare -> Inspect spoon -> Filter glare -> Compare reflections -> clothStained vestige
  w = enterEpisode(w, '002');
  assert.equal(w.dramaturgia.sceneRuntime.scene002GlareActive, true);
  w = inspectSpoonInScene002(w);
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);
  w = filterGlareInScene002(w, 'cloth');
  assert.equal(w.dramaturgia.sceneRuntime.scene002GlareActive, false);
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  w = compareReflectionsInScene002(w);
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['002'], 'realized');

  // 003 — Open jars -> Medo appears in chalk -> Label Medo jar
  w = enterEpisode(w, '003');
  w = openApothecaryJarInScene003(w, 'cinza_umida');
  assert.equal(w.dramaturgia.sceneRuntime.scene003ChalkMedoVisible, false);
  w = openApothecaryJarInScene003(w, 'medo_escuro');
  assert.equal(w.dramaturgia.sceneRuntime.scene003ChalkMedoVisible, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), false);
  w = labelMedoJarInScene003(w);
  assert.equal(w.dramaturgia.medoLabeled, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['003'], 'realized');
});

test('Contemplative silent observation plays beats, preserves indispensable facts, and records observed outcome', () => {
  const beats = getContemplativeBeats('003');
  assert.ok(beats.length >= 3);

  let w = beginContemplativeScene(createInitialWorldState(), '003');
  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), false);

  for (let i = 0; i < beats.length; i++) {
    w = advanceContemplativeScene(w);
  }

  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['003'], 'observed');
  // Indispensable narrative vestige preserved even in contemplative mode
  assert.equal(w.dramaturgia.medoLabeled, true);
});

test('Xícara 019 strikes a fictional house rule while keeping text intact and completes episode', () => {
  assert.equal(HOUSE_RULES_019.length, 6);
  const w0 = createInitialWorldState();
  const w1 = applyEpisodeAction(w0, '019', 'rule', 0);
  assert.equal(w1.dramaturgia.struckRuleIndex, 0);
  assert.equal(w1.dramaturgia.completedEpisodes.includes('019'), true);
  assert.equal(w1.dramaturgia.sceneRuntime.episodeOutcomes['019'], 'realized');
});

test('Ruptura I completes with either a Portal I vestige object or silent observation', () => {
  assert.ok(RUPTURA1_OBJECTS.length >= 10);
  const w0 = createInitialWorldState();
  const wObj = applyEpisodeAction(w0, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  assert.equal(wObj.dramaturgia.ruptura1ChosenObject, 'xicara_rachada');
  assert.equal(wObj.limiarMirrorAwakened, true);
  assert.equal(wObj.dramaturgia.completedEpisodes.includes('ruptura_1'), true);
  assert.equal(wObj.dramaturgia.sceneRuntime.episodeOutcomes['ruptura_1'], 'realized');

  const wSilent = applyEpisodeAction(w0, 'ruptura_1', 'observe');
  assert.equal(wSilent.dramaturgia.ruptura1ChosenObject, 'silencio');
  assert.equal(wSilent.dramaturgia.completedEpisodes.includes('ruptura_1'), true);
  assert.equal(wSilent.dramaturgia.sceneRuntime.episodeOutcomes['ruptura_1'], 'observed');
});

test('Ruptura II turns the Cadeira Pequena sideways without replacing the adult empty chair', () => {
  const w0 = createInitialWorldState();
  assert.equal(w0.dramaturgia.cadeiraPequenaSideways, false);
  const w1 = applyEpisodeAction(w0, 'ruptura_2', 'primary');
  assert.equal(w1.dramaturgia.ruptura2Seated, true);
  assert.equal(w1.dramaturgia.cadeiraPequenaSideways, true);
  assert.equal(w1.dramaturgia.completedEpisodes.includes('ruptura_2'), true);
});

test('Xícara 036 thermometer cools coffee across measurements while drinking early completes without penalty', () => {
  const w0 = createInitialWorldState();
  const initialHeat = w0.tableObjects.xicara.heat;
  const t0 = getThermometerTempC(0, initialHeat);

  const w1 = applyEpisodeAction(w0, '036', 'thermometer');
  const w2 = applyEpisodeAction(w1, '036', 'thermometer');
  assert.equal(w2.dramaturgia.completedEpisodes.includes('036'), false);
  assert.ok(w2.tableObjects.xicara.heat < initialHeat);
  assert.ok(getThermometerTempC(2, w2.tableObjects.xicara.heat) < t0);

  const w3 = applyEpisodeAction(w2, '036', 'thermometer');
  assert.equal(w3.dramaturgia.completedEpisodes.includes('036'), true);
  assert.equal(w3.dramaturgia.episodeVariations['036'], 'measured_cold');

  const wEarly = applyEpisodeAction(w0, '036', 'secondary');
  assert.equal(wEarly.dramaturgia.drankBeforeMeasuring, true);
  assert.equal(wEarly.dramaturgia.completedEpisodes.includes('036'), true);
  assert.equal(wEarly.dramaturgia.episodeVariations['036'], 'drank_early');
});

test('Regra de adaptação: brief observation mode completes any episode without blocking', () => {
  const w0 = createInitialWorldState();
  const wObs = applyEpisodeAction(w0, '028', 'observe');
  assert.equal(wObs.dramaturgia.completedEpisodes.includes('028'), true);
  assert.equal(wObs.dramaturgia.episodeVariations['028'], 'observed');
  assert.equal(wObs.dramaturgia.sceneRuntime.episodeOutcomes['028'], 'observed');

  // Verify organic world check for Xícara 004 when cup is moved closer to mirror
  const wNear = enterEpisode(createInitialWorldState(), '004');
  wNear.tableObjects.xicara.x = wNear.tableObjects.espelho.x - 100;
  wNear.tableObjects.xicara.y = wNear.tableObjects.espelho.y + 40;
  const snap = evaluateTableSimulation(wNear.tableObjects, 0);
  assert.equal(isEpisodeSatisfiedByWorld('004', wNear, snap), true);
});
