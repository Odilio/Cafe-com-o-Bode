import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialWorldState } from './storage';
import {
  evaluateTabletopMaterialGesture,
  getBodeActivitySequenceForEpisode,
  getDirectDoorListenChoiceFor010,
  selectNextAutonomousBodeActivity,
  shouldTriggerAutonomousChairCreakIn009,
} from './livingWorld';
import {
  advancePortal1Morning,
  getPortal1MorningStep,
} from './morningsPortal1';

test('autonomous Bode micro-activities reflect episode personality and never override dramatic poses', () => {
  const seq009 = getBodeActivitySequenceForEpisode('009');
  assert.ok(seq009.includes('olhar_cadeira_009'));
  assert.ok(!seq009.includes('beber_cafe'), 'Cup 009 stays hushed without clinking cups');

  const seq010 = getBodeActivitySequenceForEpisode('010');
  assert.ok(seq010.includes('escutar_porta_010'));

  // Protected dramatic poses must NEVER be overridden by idle micro-activities
  assert.equal(selectNextAutonomousBodeActivity('009', 'servir_cafe', null), null);
  assert.equal(selectNextAutonomousBodeActivity('003', 'manipular_objeto', null), null);
  assert.equal(selectNextAutonomousBodeActivity('007', 'direcionar_porta', null), null);
  assert.equal(selectNextAutonomousBodeActivity('008', 'empurrar_xicara', null), null);

  // Calm base poses cycle deterministically through episode-specific living activities
  const first = selectNextAutonomousBodeActivity('009', 'repouso', null);
  assert.ok(first !== null);
  assert.equal(first.id, 'olhar_cadeira_009');
  const second = selectNextAutonomousBodeActivity('009', 'repouso', first.id);
  assert.ok(second !== null);
  assert.notEqual(second.id, first.id);
});

test('Mesa Viva tabletop tactile feedback respects real coffee heat, fill, and Cup 009 strict silence', () => {
  const hotWorld = createInitialWorldState();
  hotWorld.tableObjects.xicara.fill = 0.85;
  hotWorld.tableObjects.xicara.heat = 0.82;

  const hotWarm = evaluateTabletopMaterialGesture(hotWorld, '004', 'warm_hands_on_cup');
  assert.equal(hotWarm.audioCue, 'ceramic');
  assert.equal(hotWarm.rippleCoffee, true);
  assert.match(hotWarm.impression, /calor vivo/i);

  const nudgeHot = evaluateTabletopMaterialGesture(hotWorld, '004', 'nudge_cup_on_oak');
  assert.equal(nudgeHot.leavesSubtleRing, true);
  assert.equal(nudgeHot.rippleCoffee, true);

  const coldWorld = createInitialWorldState();
  coldWorld.tableObjects.xicara.fill = 0.5;
  coldWorld.tableObjects.xicara.heat = 0.14;
  const coldWarm = evaluateTabletopMaterialGesture(coldWorld, '008', 'warm_hands_on_cup');
  assert.match(coldWarm.impression, /esfriou/i);

  const emptyWorld = createInitialWorldState();
  emptyWorld.tableObjects.xicara.fill = 0.04;
  const emptyWarm = evaluateTabletopMaterialGesture(emptyWorld, '008', 'warm_hands_on_cup');
  assert.equal(emptyWarm.rippleCoffee, false);
  assert.match(emptyWarm.impression, /vazia/i);

  // Cup 009 quiet props MUST NEVER emit audio cues
  const untouched009 = evaluateTabletopMaterialGesture(hotWorld, '009', 'touch_untouched_cup_009');
  assert.equal(untouched009.audioCue, 'none');
  const kettle009 = evaluateTabletopMaterialGesture(hotWorld, '009', 'touch_iron_kettle_009');
  assert.equal(kettle009.audioCue, 'none');

  // Cup 010 threshold cup impression reflects real reduction stages (0 -> 1 -> 2)
  const w010 = createInitialWorldState();
  w010.encounter010.doorCupReductionStage = 0;
  assert.match(
    evaluateTabletopMaterialGesture(w010, '010', 'touch_floor_cup_010').impression,
    /vapor/i
  );
  w010.encounter010.doorCupReductionStage = 1;
  assert.match(
    evaluateTabletopMaterialGesture(w010, '010', 'touch_floor_cup_010').impression,
    /metade/i
  );
  w010.encounter010.doorCupReductionStage = 2;
  assert.match(
    evaluateTabletopMaterialGesture(w010, '010', 'touch_floor_cup_010').impression,
    /fundo escuro/i
  );
});

test('Cup 010 direct door listening maps cleanly through all 5 off-stage beats and stops before napkin choice', () => {
  let world = createInitialWorldState();
  world.dramaturgia.activeEpisodeId = '010';

  const expectedSequence = [
    'escutar_arranhao_010',
    'escutar_nao_010',
    'escutar_chega_010',
    'escutar_eu_avisei_010',
    'escutar_ultima_batida_010',
  ];

  for (const expectedChoice of expectedSequence) {
    assert.equal(getDirectDoorListenChoiceFor010(world), expectedChoice);
    world = advancePortal1Morning(world, '010', expectedChoice).world;
    const step = getPortal1MorningStep(world, '010');
    // Staging-over-exposition: sensoryProse must not carry mechanical [Som...] / [Voz...] bracket labels
    assert.doesNotMatch(step.sensoryProse ?? '', /\[Som|\[Voz/i);
  }

  // Once the 5th beat completes, direct door click no longer auto-advances past the optional napkin choice
  assert.equal(world.encounter010.stepId, 'm010_ultima_batida');
  assert.equal(world.encounter010.doorCupReductionStage, 2);
  assert.equal(getDirectDoorListenChoiceFor010(world), null);
  assert.ok(
    world.encounter010.lastHeardCaption !== null && world.encounter010.lastHeardCaption.length > 0
  );
});

test('Cup 009 autonomous chair creak triggers only during quiet stillness before creak and preserves canonical sentence', () => {
  let world = createInitialWorldState();
  world.dramaturgia.activeEpisodeId = '009';

  // At initial arrival before silent pour, autonomous creak waits
  assert.equal(shouldTriggerAutonomousChairCreakIn009(world), false);

  // During silent iron-kettle pour and silence beat, autonomous creak is eligible
  world = advancePortal1Morning(world, '009', 'acompanhar_bule_ferro_009').world;
  assert.equal(world.encounter009.stepId, 'm009_bule_ferro_silencioso');
  assert.equal(shouldTriggerAutonomousChairCreakIn009(world), true);

  // Advance to the wooden chair creak beat
  world = advancePortal1Morning(world, '009', 'escutar_silencio_009').world;
  assert.equal(world.encounter009.chairCreaked, true);
  assert.equal(shouldTriggerAutonomousChairCreakIn009(world), false);

  world = advancePortal1Morning(world, '009', 'respeitar_vazio_009').world;
  const throneStep = getPortal1MorningStep(world, '009');
  assert.ok(
    throneStep.lines.some((line) => line.includes('Dar cadeira não é entregar o trono.')),
    'Canonical Cup 009 sentence must remain intact'
  );
});
