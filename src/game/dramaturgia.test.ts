import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEpisodeAction,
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
import { evaluateTableSimulation } from './simulation';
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

test('Xícara 019 strikes a fictional house rule while keeping text intact and completes episode', () => {
  assert.equal(HOUSE_RULES_019.length, 6);
  const w0 = createInitialWorldState();
  const w1 = applyEpisodeAction(w0, '019', 'rule', 0);
  assert.equal(w1.dramaturgia.struckRuleIndex, 0);
  assert.equal(w1.dramaturgia.completedEpisodes.includes('019'), true);
});

test('Ruptura I completes with either a Portal I vestige object or silent observation', () => {
  assert.ok(RUPTURA1_OBJECTS.length >= 10);
  const w0 = createInitialWorldState();
  const wObj = applyEpisodeAction(w0, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  assert.equal(wObj.dramaturgia.ruptura1ChosenObject, 'xicara_rachada');
  assert.equal(wObj.limiarMirrorAwakened, true);
  assert.equal(wObj.dramaturgia.completedEpisodes.includes('ruptura_1'), true);

  const wSilent = applyEpisodeAction(w0, 'ruptura_1', 'observe');
  assert.equal(wSilent.dramaturgia.ruptura1ChosenObject, 'silencio');
  assert.equal(wSilent.dramaturgia.completedEpisodes.includes('ruptura_1'), true);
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

  // Alternative non-punitive path: drink immediately before measuring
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

  // Also verify organic world check for Xícara 004
  const wNear = createInitialWorldState();
  wNear.tableObjects.xicara.x = wNear.tableObjects.espelho.x - 100;
  wNear.tableObjects.xicara.y = wNear.tableObjects.espelho.y + 40;
  const snap = evaluateTableSimulation(wNear.tableObjects, 0);
  assert.equal(isEpisodeSatisfiedByWorld('004', wNear, snap), true);
});
