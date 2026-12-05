import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialWorldState } from './storage';
import {
  BODE_LIVING_ACTIVITIES,
  evaluateLightReflectionStudy002,
  evaluatePerspectiveStudy006,
  evaluateTabletopMaterialGesture,
  getBodeActingPhaseTransform,
  getBodeActivitySequenceForEpisode,
  getDirectDoorListenChoiceFor010,
  getNextAutonomousListeningChoice010,
  getReplayEventFor010,
  nudgeCupOnOakTable,
  resolveMusicalMoodForEncounter,
  selectNextAutonomousBodeActivity,
  selectUnifiedBodeActing,
  shouldTriggerAutonomousChairCreakIn009,
  shouldTriggerAutonomousSilentPourIn009,
} from './livingWorld';
import { demonstrateLightRelationIn002 } from './mornings';
import {
  advancePortal1Morning,
  getPortal1MorningStep,
} from './morningsPortal1';

test('unified Bode acting coordinator respects dramatic poses, text reveal, pouring, 007 sharpening, and cup sync', () => {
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

  // Unified coordinator holds still during text reveal, active pouring, and 007 behind-counter sharpening
  assert.equal(
    selectUnifiedBodeActing({
      episodeId: '004',
      stepId: 'm004_chegada',
      basePose: 'repouso',
      currentActivityId: null,
      isTextRevealing: true,
      isDwellingInSilence: false,
      isFreeLingering: false,
      framing: 'plano_encontro',
      isPouring: false,
    }),
    null
  );
  assert.equal(
    selectUnifiedBodeActing({
      episodeId: '007',
      stepId: 'm007_chegada_faca',
      basePose: 'repouso',
      currentActivityId: null,
      isTextRevealing: false,
      isDwellingInSilence: false,
      isFreeLingering: false,
      framing: 'plano_encontro',
      isPouring: false,
    }),
    null
  );
  assert.equal(
    selectUnifiedBodeActing({
      episodeId: '009',
      stepId: 'm009_bule_ferro_silencioso',
      basePose: 'repouso',
      currentActivityId: null,
      isTextRevealing: false,
      isDwellingInSilence: false,
      isFreeLingering: false,
      framing: 'plano_encontro',
      isPouring: true,
    }),
    null
  );

  // Drinking activity sets syncsBodeCup: true so tabletop cup visually lifts with Bode
  const drinking = selectUnifiedBodeActing({
    episodeId: '004',
    stepId: 'm004_chegada',
    basePose: 'repouso',
    currentActivityId: 'olhar_chuva',
    isTextRevealing: false,
    isDwellingInSilence: false,
    isFreeLingering: false,
    framing: 'plano_encontro',
    isPouring: false,
  });
  assert.ok(drinking !== null);
  assert.equal(drinking.id, 'beber_cafe');
  assert.equal(drinking.syncsBodeCup, true);

  // Calm base poses cycle deterministically through episode-specific living activities
  const first = selectNextAutonomousBodeActivity('009', 'repouso', null);
  assert.ok(first !== null);
  assert.equal(first.id, 'olhar_cadeira_009');
  const second = selectNextAutonomousBodeActivity('009', 'repouso', first.id);
  assert.ok(second !== null);
  assert.notEqual(second.id, first.id);

  // Three-phase acting arc unfolds continuously (inicio -> desenvolvimento -> retorno) and lifts Bode's cup cleanly
  const drinkInit = getBodeActingPhaseTransform(BODE_LIVING_ACTIVITIES.beber_cafe, 'inicio');
  const drinkDev = getBodeActingPhaseTransform(BODE_LIVING_ACTIVITIES.beber_cafe, 'desenvolvimento');
  const drinkRet = getBodeActingPhaseTransform(BODE_LIVING_ACTIVITIES.beber_cafe, 'retorno');
  assert.equal(drinkInit.cupLifted, true);
  assert.equal(drinkDev.cupLifted, true);
  assert.equal(drinkRet.cupLifted, false);
  assert.ok(drinkDev.shiftY < drinkInit.shiftY, 'Desenvolvimento phase rises gently while Bode sips');
});

test('Mesa Viva tabletop tactile feedback & cup nudging persist real coordinates, coffee rings, heat, and Cup 009/010 honesty', () => {
  const hotWorld = createInitialWorldState();
  hotWorld.tableObjects.xicara.fill = 0.85;
  hotWorld.tableObjects.xicara.heat = 0.82;

  const hotWarm = evaluateTabletopMaterialGesture(hotWorld, '004', 'warm_hands_on_cup');
  assert.equal(hotWarm.audioCue, 'ceramic');
  assert.equal(hotWarm.rippleCoffee, true);
  assert.match(hotWarm.impression, /calor vivo/i);

  // True Mesa Viva persistence: nudging cup updates world.tableObjects.xicara.x and anchors ring at exact origin
  const origX = Math.round(hotWorld.tableObjects.xicara.x);
  const origY = Math.round(hotWorld.tableObjects.xicara.y);
  const nudged = nudgeCupOnOakTable(hotWorld);
  assert.equal(nudged.feedback.leavesSubtleRing, true);
  assert.notEqual(nudged.world.tableObjects.xicara.x, origX);
  assert.ok(nudged.ringAdded !== null);
  assert.equal(nudged.ringAdded.x, origX);
  assert.equal(nudged.ringAdded.y, origY);
  assert.ok(
    nudged.world.coffeeRings.some((r) => r.x === origX && r.y === origY),
    'Coffee ring MUST persist in world.coffeeRings at exact saucer origin coordinates'
  );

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

  // Cup 009 quiet props MUST NEVER emit audio cues and distinguish empty vs served second cup
  const emptyCup009 = evaluateTabletopMaterialGesture(hotWorld, '009', 'touch_untouched_cup_009');
  assert.equal(emptyCup009.audioCue, 'none');
  assert.match(emptyCup009.impression, /vazia/i);
  const servedWorld009 = {
    ...hotWorld,
    encounter009: { ...hotWorld.encounter009, secondCupServed: true },
  };
  const servedCup009 = evaluateTabletopMaterialGesture(servedWorld009, '009', 'touch_untouched_cup_009');
  assert.equal(servedCup009.audioCue, 'none');
  assert.match(servedCup009.impression, /intocada/i);
  const kettle009 = evaluateTabletopMaterialGesture(hotWorld, '009', 'touch_iron_kettle_009');
  assert.equal(kettle009.audioCue, 'none');

  // Cup 010 threshold cup impression reflects empty state AND real reduction stages (0 -> 1 -> 2)
  const w010 = createInitialWorldState();
  assert.match(
    evaluateTabletopMaterialGesture(w010, '010', 'touch_floor_cup_010').impression,
    /vazia/i
  );
  w010.encounter010.doorCupServed = true;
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

test('Cup 010 direct door listening, autonomous listening pause/resume, and replay event work cleanly without mechanical labels', () => {
  let world = createInitialWorldState();
  world.dramaturgia.activeEpisodeId = '010';
  assert.equal(getReplayEventFor010(world), null);
  assert.equal(getNextAutonomousListeningChoice010(world, false), null);

  const expectedSequence = [
    'escutar_arranhao_010',
    'escutar_nao_010',
    'escutar_chega_010',
    'escutar_eu_avisei_010',
    'escutar_ultima_batida_010',
  ];

  for (let i = 0; i < expectedSequence.length; i++) {
    const expectedChoice = expectedSequence[i];
    assert.equal(getDirectDoorListenChoiceFor010(world), expectedChoice);
    world = advancePortal1Morning(world, '010', expectedChoice).world;
    const step = getPortal1MorningStep(world, '010');
    assert.doesNotMatch(step.sensoryProse ?? '', /\[Som|\[Voz/i);

    const replay = getReplayEventFor010(world);
    assert.ok(replay !== null && replay.caption.length > 0);

    // Autonomous listening auto-advances strictly on pure waiting beats (`m010_arranhao`, `m010_chega`)
    // and pauses respectfully whenever the beat offers personal spoken reactions/questions (`m010_nao`, `m010_eu_avisei`)!
    const stepId = world.encounter010.stepId;
    if (stepId === 'm010_arranhao' || stepId === 'm010_chega') {
      assert.equal(getNextAutonomousListeningChoice010(world, false), expectedSequence[i + 1]);
      assert.equal(getNextAutonomousListeningChoice010(world, true), null);
      const silent010 = { ...world, encounter010: { ...world.encounter010, isDwellingInSilence: true } };
      assert.equal(getNextAutonomousListeningChoice010(silent010, false), null);
    } else if (stepId === 'm010_nao' || stepId === 'm010_eu_avisei') {
      assert.equal(
        getNextAutonomousListeningChoice010(world, false),
        null,
        `Autonomous listening MUST pause respectfully on personal choice beat ${stepId}`
      );
    }
  }

  // Once the 5th beat completes, direct door click & autonomous listening stop before napkin choice
  assert.equal(world.encounter010.stepId, 'm010_ultima_batida');
  assert.equal(world.encounter010.doorCupReductionStage, 2);
  assert.equal(getDirectDoorListenChoiceFor010(world), null);
  assert.equal(getNextAutonomousListeningChoice010(world, false), null);
  assert.equal(getReplayEventFor010(world)?.audioCue, 'door_knock');
});

test('Cup 009 autonomous silent pour on arrival & chair creak after pour preserve canonical sentence', () => {
  let world = createInitialWorldState();
  world.dramaturgia.activeEpisodeId = '009';

  // On arrival before silent pour, Bode may naturally serve autonomously (respecting pause & silence)
  assert.equal(shouldTriggerAutonomousSilentPourIn009(world, false), true);
  assert.equal(shouldTriggerAutonomousSilentPourIn009(world, true), false);
  // At initial arrival before silent pour, autonomous creak waits
  assert.equal(shouldTriggerAutonomousChairCreakIn009(world), false);

  // During silent iron-kettle pour and silence beat, autonomous creak is eligible & autonomous pour stops
  world = advancePortal1Morning(world, '009', 'acompanhar_bule_ferro_009').world;
  assert.equal(world.encounter009.stepId, 'm009_bule_ferro_silencioso');
  assert.equal(world.encounter009.secondCupServed, true);
  assert.equal(shouldTriggerAutonomousSilentPourIn009(world, false), false);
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

test('Demonstrative optical/perspective studies (002 & 006) and gothic musical mood mapping stay forgiving and clear', () => {
  const w002 = createInitialWorldState();
  w002.dramaturgia.activeEpisodeId = '002';
  assert.equal(evaluateLightReflectionStudy002(w002).contourClarity, 'obscured_by_glare');
  const demo002 = demonstrateLightRelationIn002(w002);
  assert.equal(demo002.changed, true);
  assert.equal(demo002.world.encounter002.clothOnLamp, true);
  assert.equal(demo002.world.encounter002.reflectionSmileState, 'softened');
  assert.equal(evaluateLightReflectionStudy002(demo002.world).contourClarity, 'filtered_legible');
  const settled002 = {
    ...demo002.world,
    encounter002: { ...demo002.world.encounter002, reflectionSmileState: 'settled_true' as const },
  };
  assert.equal(evaluateLightReflectionStudy002(settled002).contourClarity, 'settled_honest');

  const w006 = createInitialWorldState();
  assert.equal(evaluatePerspectiveStudy006(w006).releaseReached, false);
  const released006 = {
    ...w006,
    encounter006: {
      ...w006.encounter006,
      hairlineCrackHeard: true,
      vinylScratchActive: false,
      cupInspected: true,
      mirrorInspected: true,
    },
  };
  assert.equal(evaluatePerspectiveStudy006(released006).releaseReached, true);

  assert.equal(
    resolveMusicalMoodForEncounter({
      episodeId: '007',
      stepId: 'm007_decisao_limiar',
      isFreeLingering: false,
      isDwellingInSilence: false,
      isCellarZone: true,
    }),
    'aproximacao_porao'
  );
  assert.equal(
    resolveMusicalMoodForEncounter({
      episodeId: '009',
      stepId: 'm009_silencio_rangido',
      isFreeLingering: false,
      isDwellingInSilence: true,
    }),
    'permanencia'
  );
  assert.equal(
    resolveMusicalMoodForEncounter({
      episodeId: '010',
      stepId: 'm010_nao',
      isFreeLingering: false,
      isDwellingInSilence: false,
    }),
    'manifestacao'
  );
});
