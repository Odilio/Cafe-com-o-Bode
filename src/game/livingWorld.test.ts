import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASSETS,
  canOverlayBodeBlink,
  resolveBodeForegroundLayer,
  resolveBodePoseAsset,
} from './assets';
import { cafeAudio } from './audio';
import { computeBodeActionMotion, NEUTRAL_ACTION_MOTION } from './bodeActionMotion';
import {
  computeBodeVitalityFrame,
  computePostureSettleOffsetY,
  stepDampedScalar,
} from './bodeVitality';
import { createInitialWorldState } from './storage';
import type { WorldState } from './types';
import {
  advanceNapkinAdhesionAnchor005,
  BODE_ACTING_TIMING,
  BODE_LIVING_ACTIVITIES,
  canLegitimatelySipInActiveScene,
  computeBodeActingTimeline,
  computeDetachedLidPosition007,
  computeNapkinTensionCreases005,
  evaluateLightReflectionStudy002,
  evaluatePerspectiveStudy006,
  evaluateTabletopMaterialGesture,
  getBodeActingPhaseTransform,
  getBodeActivitySequenceForEpisode,
  getBodeCupCycleIntervalMs,
  getBodeCupCyclePoses,
  getDirectDoorListenChoiceFor010,
  getNextAutonomousListeningChoice010,
  getRejectedSipObservation,
  getReplayEventFor010,
  isBodeCupLifted,
  isVesselCoveredForDrinking,
  moveTabletopCupFreely,
  nudgeCupOnOakTable,
  resolveBodeCupCyclePhase,
  resolveMusicalMoodForEncounter,
  resolveSituationalAcoustic010,
  resolveSupportedObjectPosition,
  resolveSynchronizedBodePose,
  resolveUnifiedBodeEffectivePose,
  selectNextAutonomousBodeActivity,
  selectUnifiedBodeActing,
  shouldTriggerAutonomousChairCreakIn009,
  shouldTriggerAutonomousSilentPourIn009,
} from './livingWorld';
import { demonstrateLightRelationIn002, rotateSpoonIn002 } from './mornings';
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

test('§2 Cup 002 multi-factor optical discovery deflects glare across a forgiving spoon arc, responds to ripple, cloth filter, and flicker', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '002';

  // Initial harsh white glare
  const initial = evaluateLightReflectionStudy002(w, false);
  assert.equal(initial.contourClarity, 'obscured_by_glare');
  assert.equal(initial.spoonDeflectsGlare, false);
  assert.ok(initial.glareOnSpoon > 0.7);
  assert.equal(initial.coffeeExpressionPlate, 'serene_glare');
  assert.equal(initial.spoonExpressionPlate, 'tense_smile_exposed');
  assert.equal(initial.surfaceStillness, 1);

  // Rippling coffee reduces surfaceStillness smoothly
  const rippled = evaluateLightReflectionStudy002(w, true);
  assert.ok(rippled.surfaceStillness < 0.6);

  // Tilting spoon into forgiving off-glare arc deflects glare WITHOUT requiring a single pinpoint angle
  w = rotateSpoonIn002(w, 60).world;
  const deflected = evaluateLightReflectionStudy002(w, false);
  assert.equal(deflected.spoonDeflectsGlare, true);
  assert.equal(deflected.contourClarity, 'glare_deflected');
  assert.ok(deflected.glareOnSpoon < initial.glareOnSpoon);

  // Burgundy cloth over lamp softens both surfaces into filtered_legible
  const demo = demonstrateLightRelationIn002(w);
  const filtered = evaluateLightReflectionStudy002(demo.world, false);
  assert.equal(filtered.contourClarity, 'filtered_legible');
  assert.ok(filtered.glareOnCoffee < 0.3);

  // Lamp flicker settles into honest unposed reflection plate
  const settledWorld = {
    ...demo.world,
    encounter002: { ...demo.world.encounter002, reflectionSmileState: 'settled_true' as const },
  };
  const settled = evaluateLightReflectionStudy002(settledWorld, false);
  assert.equal(settled.contourClarity, 'settled_honest');
  assert.equal(settled.coffeeExpressionPlate, 'settled_calm');
  assert.equal(settled.spoonExpressionPlate, 'settled_calm');
});

test('§4 Unified cup-lift authority lifts during beber_cafe inicio/desenvolvimento and returns cleanly to oak table in retorno', () => {
  const drinkActivity = BODE_LIVING_ACTIVITIES.beber_cafe;
  assert.equal(isBodeCupLifted('repouso', drinkActivity, 'inicio'), true);
  assert.equal(isBodeCupLifted('repouso', drinkActivity, 'desenvolvimento'), true);
  assert.equal(
    isBodeCupLifted('repouso', drinkActivity, 'retorno'),
    false,
    'Cup MUST return cleanly to the oak tabletop during retorno phase'
  );
  // Base pose drinking without a living activity keeps cup lifted
  assert.equal(isBodeCupLifted('beber', null, 'inicio'), true);
  assert.equal(isBodeCupLifted('repouso', null, 'inicio'), false);
});

test('§5 3-phase Bode acting timeline supports pause/resume from prior elapsed time and cleanly completes after retorno', () => {
  const start = computeBodeActingTimeline(0);
  assert.equal(start.phase, 'inicio');
  assert.equal(start.completed, false);
  assert.equal(start.nextTransitionInMs, BODE_ACTING_TIMING.inicioEndMs);

  // Resuming after pausing midway through desenvolvimento stays in desenvolvimento with remaining ms (never resets to inicio!)
  const midDev = computeBodeActingTimeline(2100);
  assert.equal(midDev.phase, 'desenvolvimento');
  assert.equal(midDev.completed, false);
  assert.equal(midDev.nextTransitionInMs, BODE_ACTING_TIMING.desenvolvimentoEndMs - 2100);

  const retorno = computeBodeActingTimeline(5400);
  assert.equal(retorno.phase, 'retorno');
  assert.equal(retorno.completed, false);
  assert.equal(retorno.nextTransitionInMs, BODE_ACTING_TIMING.retornoEndMs - 5400);

  // Once retorno finishes, timeline signals completion so Bode exits the gesture pose cleanly
  const done = computeBodeActingTimeline(BODE_ACTING_TIMING.retornoEndMs);
  assert.equal(done.completed, true);
  assert.equal(done.nextTransitionInMs, null);
});

test('§3 Bode acting advances organically across distinct activities after prior 3-phase arc completes and resets currentActivityId to null', () => {
  const seen: string[] = [];
  let lastCompleted: (typeof BODE_LIVING_ACTIVITIES)[keyof typeof BODE_LIVING_ACTIVITIES]['id'] | null =
    null;

  for (let cycle = 0; cycle < 6; cycle++) {
    // Simulate completed previous activity: currentActivityId is null, lastActivityId remembers what finished
    const picked = selectUnifiedBodeActing({
      episodeId: '002',
      stepId: 'm002_chegada',
      basePose: 'repouso',
      currentActivityId: null,
      lastActivityId: lastCompleted,
      isTextRevealing: false,
      isDwellingInSilence: false,
      isFreeLingering: false,
      framing: 'plano_encontro',
      isPouring: false,
    });
    assert.ok(picked !== null);
    seen.push(picked.id);
    lastCompleted = picked.id;
  }

  assert.equal(
    new Set(seen).size,
    6,
    `Bode must cycle across all 6 distinct episode activities instead of repeating sequence[1]; got ${seen.join(' -> ')}`
  );
  assert.deepEqual(seen, [
    'olhar_chuva',
    'beber_cafe',
    'maos_recolhidas',
    'observar_xicara',
    'respirar_fundo',
    'repouso_atento',
  ]);
});

test('§9 Shared Mesa Viva material grammar governs covered vessels and attached vs detached object coordinates', () => {
  const w007 = createInitialWorldState();
  w007.dramaturgia.activeEpisodeId = '007';
  assert.equal(isVesselCoveredForDrinking(w007), true);
  assert.equal(
    isVesselCoveredForDrinking({
      ...w007,
      encounter007: { ...w007.encounter007, blackLidOnCup: false },
    }),
    false
  );

  const cupPos = { x: 640, y: 420 };
  const attachedPos = resolveSupportedObjectPosition(true, cupPos, null);
  assert.deepEqual(attachedPos, { x: 640, y: 420 });

  const detachedOrigin = computeDetachedLidPosition007(cupPos);
  const shiftedCupPos = { x: 692, y: 420 };
  const detachedPosAfterSlide = resolveSupportedObjectPosition(false, shiftedCupPos, detachedOrigin);
  assert.deepEqual(
    detachedPosAfterSlide,
    detachedOrigin,
    'Detached object must remain at its independent oak coordinates when its former support moves'
  );
});

test('Bode living vitality: new seated poses + foreground pairs, organic heavy sighs, blinks, and reducedMotion safety', () => {
  // 1. All 4 newly added seated poses map to dedicated seated sprites + aligned _frente layers
  const newPoseChecks: Array<['olhar_xicara' | 'escuta' | 'maos_juntas' | 'respiracao_pesada', string, string]> = [
    ['olhar_xicara', ASSETS.bodeSentadoOlharXicara, ASSETS.bodeSentadoOlharXicaraFrente],
    ['escuta', ASSETS.bodeSentadoEscuta, ASSETS.bodeSentadoEscutaFrente],
    ['maos_juntas', ASSETS.bodeSentadoMaosJuntas, ASSETS.bodeSentadoMaosJuntasFrente],
    ['respiracao_pesada', ASSETS.bodeSentadoOlhosFechados, ASSETS.bodeSentadoOlhosFechadosFrente],
  ];
  for (const [pose, expectedBody, expectedFront] of newPoseChecks) {
    const resolved = resolveBodePoseAsset(pose, undefined, 'seated');
    assert.equal(resolved, expectedBody, `Seated pose ${pose} must map to its dedicated sprite`);
    assert.equal(
      resolveBodeForegroundLayer(resolved, 'seated'),
      expectedFront,
      `Seated pose ${pose} must pair with its aligned _frente table-crossing hand layer`
    );
  }

  // Blink overlay applies on frontal seated poses, never on already-closed eyes or turned head profiles
  assert.equal(canOverlayBodeBlink(ASSETS.bodeSentadoRepouso), true);
  assert.equal(canOverlayBodeBlink(ASSETS.bodeSentadoEscuta), true);
  assert.equal(canOverlayBodeBlink(ASSETS.bodeSentadoMaosJuntas), true);
  assert.equal(canOverlayBodeBlink(ASSETS.bodeSentadoOlhosFechados), false);
  assert.equal(canOverlayBodeBlink(ASSETS.bodeSentadoJanela), false);

  // 2. Deterministic vitality clock produces normal breaths, periodic heavy sigh with exhale mist, and eye blinks
  let maxMist = 0;
  let maxBlink = 0;
  let maxSighIndex = 0;
  let sawHeavyExhale = false;
  for (let t = 0; t <= 40; t += 0.05) {
    const f = computeBodeVitalityFrame(t, { canBlink: true, isContemplative: true });
    if (f.exhaleMistOpacity > maxMist) maxMist = f.exhaleMistOpacity;
    if (f.blinkOpacity > maxBlink) maxBlink = f.blinkOpacity;
    if (f.sighIndex > maxSighIndex) maxSighIndex = f.sighIndex;
    if (f.isHeavySigh && f.sighPhase === 'exhale') sawHeavyExhale = true;
  }
  assert.ok(sawHeavyExhale, 'Vitality timeline must include periodic heavy sighs ("ar mais pesado")');
  assert.ok(maxMist > 0.35, `Expected visible heavy-exhale mist opacity > 0.35, got ${maxMist}`);
  assert.ok(maxBlink > 0.85, `Expected full eyelid closure during natural blink, got ${maxBlink}`);
  assert.ok(maxSighIndex >= 1, 'Heavy sigh edge counter must increment for hushed exhale audio');

  // 3. Reduced motion keeps Bode strictly motionless with zero blink/mist
  const still = computeBodeVitalityFrame(24.5, { reducedMotion: true, canBlink: true });
  assert.equal(still.breathY, 0);
  assert.equal(still.breathScaleX, 1);
  assert.equal(still.breathScaleY, 1);
  assert.equal(still.blinkOpacity, 0);
  assert.equal(still.exhaleMistOpacity, 0);

  // 4. Procedural heavy breath audio stays completely safe in headless environment
  assert.doesNotThrow(() => cafeAudio.playBodeHeavyBreath(0.85));
});

test('Bode click-reactive smoothing: damped weights eliminate 1-frame snaps and everyday words do not whip head turns', () => {
  // Exponential damping moves smoothly toward target with zero overshoot
  let w = 0;
  for (let i = 0; i < 20; i++) {
    const next = stepDampedScalar(w, 1, 0.032, 0.26);
    assert.ok(next >= w && next <= 1, `Damped weight must be monotonic in [0..1], got ${next}`);
    w = next;
  }
  assert.ok(w > 0.85 && w < 1, `Expected smooth convergence after ~0.64s, got ${w}`);
  assert.equal(stepDampedScalar(0.4, 1, 0, 0.26), 0.4, 'Zero dt preserves exact state on pause');

  // Posture settle cushion rises gently then returns strictly to 0
  assert.equal(computePostureSettleOffsetY(0), 0);
  const midSettle = computePostureSettleOffsetY(0.24);
  assert.ok(midSettle > 1.0 && midSettle <= 1.8, `Expected gentle settle dip, got ${midSettle}`);
  assert.equal(computePostureSettleOffsetY(0.8), 0);
  assert.equal(computePostureSettleOffsetY(0.24, true), 0, 'Reduced motion suppresses settle');

  // Blending heavySighBlend smoothly interpolates breathY without a discontinuous jump
  const calmFrame = computeBodeVitalityFrame(16.0, { heavySighBlend: 0, suppressHeavySigh: false });
  const halfFrame = computeBodeVitalityFrame(16.0, { heavySighBlend: 0.5, suppressHeavySigh: false });
  const fullFrame = computeBodeVitalityFrame(16.0, { heavySighBlend: 1, suppressHeavySigh: false });
  const expectedMidY = (calmFrame.breathY + fullFrame.breathY) / 2;
  assert.ok(
    Math.abs(halfFrame.breathY - expectedMidY) < 0.08,
    `Expected continuous sigh blend midpoint ~${expectedMidY}, got ${halfFrame.breathY}`
  );

  // Clicking through dialogue lines does NOT force pose cuts; Bode remains calmly in his natural cycle pose
  const duringRoutineClick = resolveSynchronizedBodePose({
    episodeId: '001',
    stepId: 'mov4_presenca',
    basePose: 'repouso',
    naturalCyclePose: 'maos_juntas',
    activeUnit: {
      speakerRole: 'bode',
      text: 'A chuva continua batendo nos vidros altos enquanto o café esfria.',
      isSensoryContext: false,
    },
  });
  assert.equal(duringRoutineClick, 'maos_juntas');

  // Genuine physical necessities (pouring coffee, protected manifestations) still override immediately
  const duringPour = resolveSynchronizedBodePose({
    episodeId: '001',
    stepId: 'mov4_presenca',
    basePose: 'repouso',
    naturalCyclePose: 'maos_juntas',
    isPouring: true,
  });
  assert.equal(duringPour, 'servir_cafe');

  // Natural cup-phase resolver adapts Bode's calm posture pool to the part of the morning
  assert.equal(
    resolveBodeCupCyclePhase({ episodeId: '001', stepId: 'mov2_limiar', coffeeServed: false }),
    'abertura'
  );
  assert.equal(
    resolveBodeCupCyclePhase({ episodeId: '001', stepId: 'mov5_pergunta_humana_1', coffeeServed: true }),
    'mesa'
  );
  assert.equal(
    resolveBodeCupCyclePhase({ episodeId: '001', stepId: 'mov7_vapor_escada', coffeeServed: true }),
    'aprofundamento'
  );
  assert.equal(
    resolveBodeCupCyclePhase({
      episodeId: '001',
      stepId: 'mov5_pergunta_humana_1',
      coffeeServed: true,
      isDwellingInSilence: true,
    }),
    'permanencia'
  );

  assert.ok(getBodeCupCyclePoses('mesa', { canSipOwnCup: true }).includes('beber'));
  assert.ok(!getBodeCupCyclePoses('mesa', { canSipOwnCup: false }).includes('beber'));
  assert.ok(getBodeCupCycleIntervalMs(0, 'mesa') >= 13000, 'Natural cycle cadence must be calm and unhurried');
});

test('computeBodeActionMotion delivers fluid weighted arcs for servir_cafe, direcionar_porta, empurrar_xicara, beber, and honors reducedMotion', () => {
  // 1. SERVIR CAFÉ: approaching lifts kettle & counter-tilts -> pouring tips forward & lifts spout cleanly -> retreating glides home
  const approachMid = computeBodeActionMotion({
    pose: 'servir_cafe',
    poseElapsedSec: 0.32,
    pourPhase: 'approaching',
    pourPhaseElapsedSec: 0.32,
    pourPhaseDurationSec: 0.64,
  });
  assert.ok(approachMid.dy < -3, `Expected kettle lift during approaching, got dy=${approachMid.dy}`);
  assert.ok(
    approachMid.rotateDeg < -0.2,
    `Expected anticipation counter-tilt before tipping kettle, got rotateDeg=${approachMid.rotateDeg}`
  );

  const pourMid = computeBodeActionMotion({
    pose: 'servir_cafe',
    poseElapsedSec: 1.1,
    pourPhase: 'pouring',
    pourPhaseElapsedSec: 0.54,
    pourPhaseDurationSec: 1.08,
  });
  assert.ok(pourMid.rotateDeg > 1.5, `Expected forward kettle pour tilt, got rotateDeg=${pourMid.rotateDeg}`);
  assert.ok(pourMid.dx > 6, `Expected forward pour reach, got dx=${pourMid.dx}`);

  const pourCutoff = computeBodeActionMotion({
    pose: 'servir_cafe',
    poseElapsedSec: 1.7,
    pourPhase: 'pouring',
    pourPhaseElapsedSec: 1.06,
    pourPhaseDurationSec: 1.08,
  });
  assert.ok(
    pourCutoff.rotateDeg < pourMid.rotateDeg,
    `Expected spout lift cut-off to ease tilt near end of pour (${pourCutoff.rotateDeg} < ${pourMid.rotateDeg})`
  );

  const retreatEnd = computeBodeActionMotion({
    pose: 'servir_cafe',
    poseElapsedSec: 2.36,
    pourPhase: 'retreating',
    pourPhaseElapsedSec: 0.64,
    pourPhaseDurationSec: 0.64,
  });
  assert.equal(retreatEnd.dx, 0);
  assert.equal(retreatEnd.dy, 0);
  assert.equal(retreatEnd.rotateDeg, 0);
  assert.equal(retreatEnd.scale, 1);

  // 2. DIRECIONAR PORTA: subtle inward gathering anticipation -> rightward turn + indication nod -> poised hold
  const doorGather = computeBodeActionMotion({
    pose: 'direcionar_porta',
    poseElapsedSec: 0.2,
    pourPhase: 'idle',
    pourPhaseElapsedSec: 0,
    pourPhaseDurationSec: 0.64,
  });
  assert.ok(doorGather.dx < -1, `Expected subtle inward gathering before turning, got dx=${doorGather.dx}`);
  assert.ok(doorGather.rotateDeg < -0.1, `Expected anticipation tilt before turning, got ${doorGather.rotateDeg}`);

  const doorTurnPeak = computeBodeActionMotion({
    pose: 'direcionar_porta',
    poseElapsedSec: 1.12,
    pourPhase: 'idle',
    pourPhaseElapsedSec: 0,
    pourPhaseDurationSec: 0.64,
  });
  assert.ok(doorTurnPeak.dx > 8, `Expected graceful rightward turn toward cellar door, got dx=${doorTurnPeak.dx}`);
  assert.ok(doorTurnPeak.rotateDeg > 1.0, `Expected rightward shoulder turn, got rotateDeg=${doorTurnPeak.rotateDeg}`);

  const doorHold = computeBodeActionMotion({
    pose: 'direcionar_porta',
    poseElapsedSec: 2.6,
    pourPhase: 'idle',
    pourPhaseElapsedSec: 0,
    pourPhaseDurationSec: 0.64,
  });
  assert.equal(doorHold.dx, 11);
  assert.equal(doorHold.rotateDeg, 1.18);

  // 3. EMPURRAR XÍCARA & BEBER smooth arcs
  const pushPeak = computeBodeActionMotion({
    pose: 'empurrar_xicara',
    poseElapsedSec: 0.72,
    pourPhase: 'idle',
    pourPhaseElapsedSec: 0,
    pourPhaseDurationSec: 0.64,
  });
  assert.ok(pushPeak.dx > 8 && pushPeak.dy > 3);

  const sipHold = computeBodeActionMotion({
    pose: 'beber',
    poseElapsedSec: 1.6,
    pourPhase: 'idle',
    pourPhaseElapsedSec: 0,
    pourPhaseDurationSec: 0.64,
  });
  assert.ok(sipHold.dy < -2 && sipHold.rotateDeg < 0);

  // 4. Reduced motion returns strict neutral
  const reduced = computeBodeActionMotion({
    pose: 'servir_cafe',
    poseElapsedSec: 0.5,
    pourPhase: 'pouring',
    pourPhaseElapsedSec: 0.5,
    pourPhaseDurationSec: 1.08,
    reducedMotion: true,
  });
  assert.deepEqual(reduced, NEUTRAL_ACTION_MOTION);
});

test('Bode dramaticStillness dampens chest breathing amplitude and suppresses heavy sighs', () => {
  // Sample mid-inhale of ordinary cycle (t = 2.8s) and heavy-sigh exhale slot (t = 17.0s)
  const normalBreath = computeBodeVitalityFrame(2.8, { dramaticStillness: false });
  const stillBreath = computeBodeVitalityFrame(2.8, { dramaticStillness: true });
  assert.ok(
    Math.abs(stillBreath.breathY) < Math.abs(normalBreath.breathY),
    `Expected dramaticStillness to dampen breathY (${stillBreath.breathY} vs ${normalBreath.breathY})`
  );

  const normalSigh = computeBodeVitalityFrame(17.0, { dramaticStillness: false });
  const stillSigh = computeBodeVitalityFrame(17.0, { dramaticStillness: true });
  assert.equal(normalSigh.isHeavySigh, true);
  assert.equal(stillSigh.isHeavySigh, false);
  assert.equal(stillSigh.exhaleMistOpacity, 0);
  assert.equal(stillSigh.sighIndex, 0);
});

test('Item 17: resolveUnifiedBodeEffectivePose preserves protected actions, avoids indiscriminate olhar_xicara, and halts to escuta on 010 sound', () => {
  // Protected poses are never interrupted by tabletop attention
  for (const protectedPose of [
    'servir_cafe',
    'beber',
    'manipular_objeto',
    'direcionar_porta',
    'empurrar_xicara',
  ] as const) {
    assert.equal(
      resolveUnifiedBodeEffectivePose({
        synchronizedPose: protectedPose,
        isPouringAny: protectedPose === 'servir_cafe',
        isBodeBehindCounter: false,
        isManipulatingPlayerCup: true,
      }),
      protectedPose,
      `Protected pose ${protectedPose} must never be overridden by player attention`
    );
  }

  // Manipulating unrelated props (isManipulatingPlayerCup === false) does NOT trigger indiscriminate olhar_xicara
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'repouso',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: false,
    }),
    'repouso'
  );
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'maos_juntas',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: false,
    }),
    'maos_juntas'
  );

  // Direct player cup manipulation on an unguarded neutral pose gently draws Bode's gaze
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'repouso',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: true,
    }),
    'olhar_xicara'
  );

  // Cup 010 acoustic interruption halts Bode cleanly into listening stillness on unguarded poses
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'repouso',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: true,
      acousticInterruptionHalt: true,
    }),
    'escuta'
  );
});

test('Item 19: resolveSituationalAcoustic010 interrupts naturally in 5-event order without gating on reading completion', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '010';

  // First sound (scratch) fires naturally on arrival even when paused === false (and pauses cleanly when paused === true)
  const pausedFirst = resolveSituationalAcoustic010(w, { paused: true });
  assert.equal(pausedFirst, null);

  const arrivalScratch = resolveSituationalAcoustic010(w, {
    paused: false,
    playerInteractedOnTable: false,
  });
  assert.ok(arrivalScratch !== null);
  assert.equal(arrivalScratch.choiceId, 'escutar_arranhao_010');

  // Interacting at the table lets the scratch interrupt ordinary activity earlier
  const interruptedScratch = resolveSituationalAcoustic010(w, {
    paused: false,
    playerInteractedOnTable: true,
  });
  assert.ok(interruptedScratch !== null);
  assert.equal(interruptedScratch.choiceId, 'escutar_arranhao_010');
  assert.ok(interruptedScratch.delayMs < arrivalScratch.delayMs);

  // Turning toward the door behind the chair accelerates acoustic perception naturally
  const lookingAtDoorWorld = {
    ...w,
    encounter010: { ...w.encounter010, spatialZone: 'behind_chair_door' as const },
  };
  const doorScratch = resolveSituationalAcoustic010(lookingAtDoorWorld, {
    paused: false,
    playerInteractedOnTable: false,
  });
  assert.ok(doorScratch !== null);
  assert.ok(doorScratch.delayMs < arrivalScratch.delayMs);

  // Progress through all 5 canonical acoustic beats in exact order
  const expectedOrder = [
    'escutar_arranhao_010',
    'escutar_nao_010',
    'escutar_chega_010',
    'escutar_eu_avisei_010',
    'escutar_ultima_batida_010',
  ];
  for (const expectedChoice of expectedOrder) {
    const plan = resolveSituationalAcoustic010(w, { paused: false });
    assert.ok(plan !== null, `Expected situational acoustic plan for ${expectedChoice}`);
    assert.equal(plan.choiceId, expectedChoice);
    w = advancePortal1Morning(w, '010', expectedChoice).world;
  }

  // After the 5th acoustic event, situational controller stops cleanly before napkin choice
  assert.equal(resolveSituationalAcoustic010(w, { paused: false }), null);
});

test('Part I Item 3: canLegitimatelySipInActiveScene shares exact domain sip guards across 001, 007, 014, empty cup, and Bode service', () => {
  const base = createInitialWorldState();

  // Episode 001: blocked on mov2_limiar and before coffee is served, allowed once served with liquid
  const arrival001 = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '001' as const },
    encounter001: { ...base.encounter001, stepId: 'mov2_limiar' as const, coffeeServedInEncounter: false },
  };
  assert.equal(canLegitimatelySipInActiveScene(arrival001).canSip, false);

  const unserved001 = {
    ...arrival001,
    tableObjects: { ...base.tableObjects, xicara: { ...base.tableObjects.xicara, fill: 0.72 } },
    encounter001: { ...arrival001.encounter001, stepId: 'mov4_oferta_cafe' as const, coffeeServedInEncounter: false },
  };
  assert.equal(canLegitimatelySipInActiveScene(unserved001).canSip, false);
  assert.equal(canLegitimatelySipInActiveScene(unserved001).reason, 'not_served_001');

  const served001 = {
    ...unserved001,
    encounter001: { ...unserved001.encounter001, coffeeServedInEncounter: true },
  };
  assert.equal(canLegitimatelySipInActiveScene(served001).canSip, true);

  const emptyServed001 = {
    ...served001,
    tableObjects: { ...base.tableObjects, xicara: { ...base.tableObjects.xicara, fill: 0 } },
  };
  assert.equal(canLegitimatelySipInActiveScene(emptyServed001).canSip, false);
  assert.equal(canLegitimatelySipInActiveScene(emptyServed001).reason, 'cup_empty');

  // Active Bode coffee service blocks sipping everywhere
  const duringService = {
    ...served001,
    bodeCoffeeService: {
      active: true,
      phase: 'drinking' as const,
      reaction: 'Forte.',
      sipConsumed: false,
      originCupPos: { x: 500, y: 400 },
      servingCupPos: { x: 500, y: 310 },
      drinkSnapshot: base.currentDrink!,
    },
  };
  assert.equal(canLegitimatelySipInActiveScene(duringService).canSip, false);
  assert.equal(canLegitimatelySipInActiveScene(duringService).reason, 'bode_service_active');

  // Episode 007: black porcelain lid blocks sipping until lifted
  const lidCovered007 = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '007' as const },
    tableObjects: { ...base.tableObjects, xicara: { ...base.tableObjects.xicara, fill: 0.8 } },
    encounter007: { ...base.encounter007, blackLidOnCup: true, spatialStage: 'table' as const },
  };
  assert.equal(canLegitimatelySipInActiveScene(lidCovered007).canSip, false);
  assert.equal(canLegitimatelySipInActiveScene(lidCovered007).reason, 'lid_covered_007');
  assert.equal(
    canLegitimatelySipInActiveScene({
      ...lidCovered007,
      encounter007: { ...lidCovered007.encounter007, blackLidOnCup: false },
    }).canSip,
    true
  );

  // Episode 014: blocked before orientation decision and in silence, allowed at decisao_uso / gesto_beber
  const early014 = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '014' as const },
    tableObjects: { ...base.tableObjects, xicara: { ...base.tableObjects.xicara, fill: 0.8 } },
    encounter014: { ...base.encounter014, stepId: 'm014_examinar_porcelana' as const, isDwellingInSilence: false },
  };
  assert.equal(canLegitimatelySipInActiveScene(early014).canSip, false);
  assert.equal(canLegitimatelySipInActiveScene(early014).reason, 'orientation_pending_014');

  const ready014 = {
    ...early014,
    encounter014: { ...early014.encounter014, stepId: 'm014_gesto_beber' as const },
  };
  assert.equal(canLegitimatelySipInActiveScene(ready014).canSip, true);

  const silence014 = {
    ...ready014,
    encounter014: { ...ready014.encounter014, isDwellingInSilence: true },
  };
  assert.equal(canLegitimatelySipInActiveScene(silence014).canSip, false);
  assert.equal(canLegitimatelySipInActiveScene(silence014).reason, 'dwelling_silence_014');
});

test('Part III Item 9: resolveUnifiedBodeEffectivePose ignores routine cup nudges and responds to dramatic significance', () => {
  // Routine small cup slide on the oak surface does not mechanically snap Bode to olhar_xicara
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'repouso',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: true,
      cupInteractionSignificance: 'routine',
    }),
    'repouso'
  );

  // Meaningful cup lift/pour gently draws Bode's gaze when unguarded
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'repouso',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: true,
      cupInteractionSignificance: 'meaningful',
    }),
    'olhar_xicara'
  );

  // Dramatic cue (e.g., 009 chair creak or 013 bell) shifts unguarded pose while respecting protected actions
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'repouso',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: false,
      dramaticAttentionPose: 'escuta',
    }),
    'escuta'
  );
  assert.equal(
    resolveUnifiedBodeEffectivePose({
      synchronizedPose: 'beber',
      isPouringAny: false,
      isBodeBehindCounter: false,
      isManipulatingPlayerCup: false,
      dramaticAttentionPose: 'escuta',
    }),
    'beber'
  );
});

test('Part V Item 16: napkin adhesion creep is frequency-invariant and tension creases derive from pull direction', () => {
  // Simulate dragging 96px over 320ms at 4 coarse events (low-Hz) vs 32 fine events (high-Hz)
  const simulateDrag = (steps: number) => {
    let anchor = advanceNapkinAdhesionAnchor005(null, { x: 60, y: 0 }, 0, 0);
    const totalDist = 96;
    const totalMs = 320;
    for (let i = 1; i <= steps; i++) {
      const targetX = 60 + (totalDist * i) / steps;
      anchor = advanceNapkinAdhesionAnchor005(
        anchor,
        { x: targetX, y: 0 },
        totalDist / steps,
        totalMs / steps
      );
    }
    return anchor;
  };

  const coarseAnchor = simulateDrag(4);
  const fineAnchor = simulateDrag(32);

  // Must resist (stay well behind target 156) and stay closely consistent across polling rates
  assert.ok(coarseAnchor.x > 65 && coarseAnchor.x < 135, `coarseAnchor.x=${coarseAnchor.x}`);
  assert.ok(fineAnchor.x > 65 && fineAnchor.x < 135, `fineAnchor.x=${fineAnchor.x}`);
  assert.ok(
    Math.abs(coarseAnchor.x - fineAnchor.x) < 12,
    `Expected frequency-invariant creep, got coarse=${coarseAnchor.x} vs fine=${fineAnchor.x}`
  );

  // Paper-surface directional tension creases
  assert.equal(computeNapkinTensionCreases005(0, 0, 0).length, 0);
  const creases = computeNapkinTensionCreases005(48, 12, 0.72);
  assert.equal(creases.length, 3);
  assert.ok(creases[1].x2 > creases[1].x1, 'Crease should radiate along pull direction');
  assert.ok(creases[1].opacity > creases[0].opacity, 'Central stress pleat should be strongest');
});

test('Part V Item 17 & Part VII Item 20: post-discovery free material experimentation works without restarting manifestations', async () => {
  const { rotateSpoonIn002, rotateCupIn014 } = await import('./mornings');
  const { moveSecondCupIn004 } = await import('./morningsPortal1');
  const { moveCupFreelyAfterCutIn015 } = await import('./morningsPortal1Late');
  const { enterEpisode } = await import('./dramaturgia');

  // Cup 002: rotate spoon after discovery & in silence without duplicating discovery events or changing step
  let w002 = enterEpisode(createInitialWorldState(), '002');
  w002 = {
    ...w002,
    encounter002: {
      ...w002.encounter002,
      stepId: 'm002_silencio_livre',
      spoonObserved: true,
      reflectionSmileState: 'settled_true',
      isDwellingInSilence: true,
    },
  };
  const prevSpoonEvents = w002.narrativeObjects.colher_prata?.history.length ?? 0;
  const rot002 = rotateSpoonIn002(w002, 34);
  assert.equal(rot002.changed, true);
  assert.equal(rot002.world.encounter002.stepId, 'm002_silencio_livre');
  assert.equal(
    rot002.world.narrativeObjects.colher_prata?.history.length ?? 0,
    prevSpoonEvents
  );

  // Cup 004: separate second cup freely after comparison & in silence without re-registering discovery
  let w004 = enterEpisode(createInitialWorldState(), '004');
  w004 = {
    ...w004,
    encounter004: {
      ...w004.encounter004,
      stepId: 'm004_comparacao',
      cupsCompared: true,
      isDwellingInSilence: true,
      secondCupPos: { x: 640, y: 440 },
    },
  };
  const moved004 = moveSecondCupIn004(w004, 760, 460);
  assert.equal(moved004.changed, true);
  assert.equal(moved004.world.encounter004.stepId, 'm004_comparacao');
  assert.ok((moved004.world.encounter004.secondCupPos?.x ?? 0) > 700);

  // Cup 014: rotate porcelain freely on closing / silence without consuming coffee or resetting step
  let w014 = enterEpisode(createInitialWorldState(), '014');
  w014 = {
    ...w014,
    tableObjects: {
      ...w014.tableObjects,
      xicara: { ...w014.tableObjects.xicara, fill: 0.62 },
    },
    encounter014: {
      ...w014.encounter014,
      stepId: 'm014_fechamento',
      markExamined: true,
      isDwellingInSilence: true,
    },
  };
  const rot014 = rotateCupIn014(w014, 36);
  assert.equal(rot014.changed, true);
  assert.equal(rot014.world.encounter014.stepId, 'm014_fechamento');
  assert.equal(rot014.world.tableObjects.xicara.fill, 0.62);

  // Cup 015: move cup freely again after resolution without re-triggering knife cleanup or announcement
  let w015 = enterEpisode(createInitialWorldState(), '015');
  w015 = {
    ...w015,
    lastObservation: 'Repouso quieto.',
    encounter015: {
      ...w015.encounter015,
      stepId: 'm015_silencio_livre',
      cordCut: true,
      cupMovedFreelyAfterCut: true,
      bodePutKnifeAway: true,
      bodeKnifeStage: 'put_away',
      cupX: 28,
      cupY: 60,
    },
  };
  const moved015 = moveCupFreelyAfterCutIn015(w015, { x: 46, y: 64 });
  assert.equal(moved015.changed, true);
  assert.equal(moved015.world.encounter015.bodeKnifeStage, 'put_away');
  assert.equal(moved015.world.lastObservation, 'Repouso quieto.');
  assert.equal(moved015.world.encounter015.cupX, 46);
});

test('Continuidade Part I Item 1: getRejectedSipObservation pairs with canLegitimatelySipInActiveScene without mutating consumption', () => {
  assert.ok(getRejectedSipObservation('lid_covered_007')?.includes('tampa preta'));
  assert.ok(getRejectedSipObservation('cup_empty')?.includes('vazia'));
  assert.ok(getRejectedSipObservation('not_served_001')?.includes('bule'));
  assert.ok(getRejectedSipObservation('orientation_pending_014')?.includes('alça'));
  assert.ok(getRejectedSipObservation('dwelling_silence_014')?.includes('silêncio'));
  assert.equal(getRejectedSipObservation('bode_service_active'), null);
  assert.equal(getRejectedSipObservation('away_from_table'), null);
  assert.equal(getRejectedSipObservation(undefined), null);
});

test('Continuidade Part I Item 2: Cup 002 cloth & Cup 004 second cup allow post-discovery material freedom without re-recording discovery or clobbering lastObservation', async () => {
  const { toggleClothFilterIn002, setClothCoverageIn002 } = await import('./mornings');
  const { moveSecondCupIn004 } = await import('./morningsPortal1');
  const { enterEpisode } = await import('./dramaturgia');

  // Cup 002 post-discovery cloth play updates lighting live while preserving lastObservation & pano_bordo history
  let w002 = enterEpisode(createInitialWorldState(), '002');
  w002 = {
    ...w002,
    lastObservation: 'A manhã repousa em silêncio após a luz assentar.',
    encounter002: {
      ...w002.encounter002,
      stepId: 'm002_silencio_livre',
      hadFilteredLamp: true,
      lampFlickered: true,
      reflectionSmileState: 'settled_true',
      clothOnLamp: false,
      clothCoverage: 0,
      isDwellingInSilence: true,
    },
  };
  const prevClothEvents = w002.narrativeObjects.pano_bordo?.history.length ?? 0;
  const toggled = toggleClothFilterIn002(w002, false, false);
  assert.equal(toggled.changed, true);
  assert.equal(toggled.world.encounter002.clothOnLamp, true);
  assert.ok(
    toggled.world.encounter002.lampHarshness > 0.2 && toggled.world.encounter002.lampHarshness < 0.5,
    `expected intermediate filtered lampHarshness, got ${toggled.world.encounter002.lampHarshness}`
  );
  assert.equal(toggled.world.lastObservation, 'A manhã repousa em silêncio após a luz assentar.');
  assert.equal(toggled.world.narrativeObjects.pano_bordo?.history.length ?? 0, prevClothEvents);

  const dragged = setClothCoverageIn002(toggled.world, 0.1, { allowStepAdvance: true });
  assert.equal(dragged.changed, true);
  assert.equal(dragged.world.encounter002.clothOnLamp, false);
  assert.equal(dragged.world.lastObservation, 'A manhã repousa em silêncio após a luz assentar.');
  assert.equal(dragged.world.narrativeObjects.pano_bordo?.history.length ?? 0, prevClothEvents);

  // Cup 004 post-discovery second cup movement preserves lastObservation
  let w004 = enterEpisode(createInitialWorldState(), '004');
  w004 = {
    ...w004,
    lastObservation: 'As duas superfícies já devolveram o mesmo traço.',
    encounter004: {
      ...w004.encounter004,
      stepId: 'm004_comparacao',
      cupsCompared: true,
      secondCupPos: { x: 640, y: 440 },
    },
  };
  const moved004 = moveSecondCupIn004(w004, 780, 450);
  assert.equal(moved004.changed, true);
  assert.equal(moved004.world.lastObservation, 'As duas superfícies já devolveram o mesmo traço.');
  assert.ok((moved004.world.encounter004.secondCupPos?.x ?? 0) > 740);
});

test('Continuidade Part I Item 3: Cup 009 chair focus target produces dedicated chair framing distinct from door framing', async () => {
  const { getSharedCameraTransform } = await import('../components/encounter/encounterStageAssets');
  const encontroDefault = getSharedCameraTransform('plano_encontro', 0, 'default');
  const encontroChair = getSharedCameraTransform('plano_encontro', 0, 'chair');
  const aproxChair = getSharedCameraTransform('plano_aproximado', 0, 'chair');
  const aproxDoor = getSharedCameraTransform('plano_aproximado', 0, 'door');
  assert.notEqual(encontroChair, encontroDefault);
  assert.notEqual(aproxChair, aproxDoor);
  assert.ok(aproxChair.includes('translate3d(-52px, 14px, 0)'));
});

test('Continuidade Part I Item 4: ringBrassBellIn013 preserves exact live dragged spoon coordinates without snapping back', async () => {
  const { startSugarActionIn013, ringBrassBellIn013 } = await import('./morningsPortal1Late');
  const { enterEpisode } = await import('./dramaturgia');

  let w013 = enterEpisode(createInitialWorldState(), '013');
  w013 = startSugarActionIn013(w013, { x: 56, y: 57 }).world;
  const rung = ringBrassBellIn013(w013, { x: 64.4, y: 52.8 });
  assert.equal(rung.changed, true);
  assert.equal(rung.world.encounter013.bellRung, true);
  assert.deepEqual(rung.world.encounter013.spoonPos, { x: 64.4, y: 52.8 });
  assert.deepEqual(rung.world.encounter013.sugarInterruptedAtPos, { x: 64.4, y: 52.8 });

  // Clamps out-of-bounds coordinates safely
  const clamped = ringBrassBellIn013(w013, { x: 99, y: 5 });
  assert.deepEqual(clamped.world.encounter013.sugarInterruptedAtPos, { x: 88, y: 20 });
});

test('Continuidade Part III Item 9: Cup 007 spatial return preserves detached black lid, lid position, steam, and key state on the table', async () => {
  const { toggleBlackLidIn007, moveBlackLidIn007, stepSpatialStageIn007, useKeyOnCellarDoorIn007 } = await import('./morningsPortal1');
  const { enterEpisode } = await import('./dramaturgia');

  let w007 = enterEpisode(createInitialWorldState(), '007');
  w007 = {
    ...w007,
    encounter007: {
      ...w007.encounter007,
      doorRecognized: true,
      keyPresented: true,
      darkSteamObserved: true,
    },
  };
  w007 = toggleBlackLidIn007(w007).world;
  w007 = moveBlackLidIn007(w007, 310, 470).world;
  const lidPosBefore = { ...w007.encounter007.blackLidPos! };
  const cupFillBefore = w007.tableObjects.xicara.fill;

  w007 = stepSpatialStageIn007(w007, 'hall_mid').world;
  assert.equal(w007.encounter007.spatialStage, 'hall_mid');
  w007 = stepSpatialStageIn007(w007, 'cellar_threshold').world;
  assert.equal(w007.encounter007.spatialStage, 'cellar_threshold');
  w007 = useKeyOnCellarDoorIn007(w007).world;
  assert.equal(w007.encounter007.latchTested, true);

  const backAtTable = stepSpatialStageIn007(w007, 'table').world;
  assert.equal(backAtTable.encounter007.spatialStage, 'table');
  assert.equal(backAtTable.encounter007.blackLidOnCup, false);
  assert.deepEqual(backAtTable.encounter007.blackLidPos, lidPosBefore);
  assert.equal(backAtTable.encounter007.darkSteamObserved, true);
  assert.equal(backAtTable.encounter007.latchTested, true);
  assert.equal(backAtTable.tableObjects.xicara.fill, cupFillBefore);
});

test('Continuidade Part V Item 15: Cup 011 settled repose decouples animal position from subsequent water bowl moves', async () => {
  const { computeAnimal011StagePlacement } = await import('./morningsPortal1Late');
  const drinkingNear = computeAnimal011StagePlacement('consumption', { x: 64, y: 78 }, {
    eyesVisible: true,
    approachProgress: 1,
    consumptionSettled: false,
  });
  const drinkingMoved = computeAnimal011StagePlacement('consumption', { x: 48, y: 80 }, {
    eyesVisible: true,
    approachProgress: 1,
    consumptionSettled: false,
  });
  assert.equal(drinkingNear.isBowlAnchored, true);
  assert.notEqual(drinkingNear.leftPct, drinkingMoved.leftPct);

  const settledA = computeAnimal011StagePlacement('consumption', { x: 64, y: 78 }, {
    eyesVisible: true,
    approachProgress: 1,
    consumptionSettled: true,
  });
  const settledB = computeAnimal011StagePlacement('consumption', { x: 40, y: 82 }, {
    eyesVisible: true,
    approachProgress: 1,
    consumptionSettled: true,
  });
  assert.equal(settledA.isBowlAnchored, false);
  assert.equal(settledA.spriteKey, 'observando');
  assert.equal(settledA.leftPct, settledB.leftPct);
  assert.equal(settledA.topPct, settledB.topPct);
});

test('Continuidade Part VI Item 17: Cup 013 post-bell spoon drop resolves return/set-down, continue-to-cup, or calm mid-air pause without forcing a choice', async () => {
  const {
    resolveCup013PostBellDropDecision,
    startSugarActionIn013,
    ringBrassBellIn013,
    chooseSugarAfterNoIn013,
  } = await import('./morningsPortal1Late');

  const cupPct = { x: 64, y: 72 };
  // Return to sugar bowl -> set_down
  assert.equal(resolveCup013PostBellDropDecision({ x: 52, y: 65 }, cupPct), 'set_down');
  // Set down calmly on oak table away from cup -> set_down
  assert.equal(resolveCup013PostBellDropDecision({ x: 42, y: 74 }, cupPct), 'set_down');
  // Continue onto the player's coffee cup -> used_later
  assert.equal(resolveCup013PostBellDropDecision({ x: 64, y: 70 }, cupPct), 'used_later');
  // Released mid-air between bowl and cup -> null (remains suspended without forcing)
  assert.equal(resolveCup013PostBellDropDecision({ x: 58, y: 52 }, cupPct), null);

  // End-to-end physical return preserves player's final placement
  let w = createInitialWorldState();
  w = {
    ...w,
    visit: { ...w.visit, episodeId: '013', phase: 'active' },
    dramaturgia: { ...w.dramaturgia, activeEpisodeId: '013' },
  };
  w = startSugarActionIn013(w, { x: 57, y: 56 }).world;
  w = ringBrassBellIn013(w, { x: 59, y: 55 }).world;
  const setDownRes = chooseSugarAfterNoIn013(w, 'set_down', { x: 44, y: 75 });
  assert.equal(setDownRes.changed, true);
  assert.equal(setDownRes.world.encounter013.sugarDecision, 'set_down');
  assert.deepEqual(setDownRes.world.encounter013.spoonPos, { x: 44, y: 75 });
  assert.equal(setDownRes.world.encounter013.coffeeSweetenedLater, false);

  const continueRes = chooseSugarAfterNoIn013(w, 'used_later', { x: 64, y: 72 });
  assert.equal(continueRes.changed, true);
  assert.equal(continueRes.world.encounter013.sugarDecision, 'used_later');
  assert.equal(continueRes.world.encounter013.coffeeSweetenedLater, true);
});

test('Continuidade Part VII Items 20–21: Cup 016 lantern stays continuously responsive after discovery and 1 illuminated shelf vestige suffices while unlit vestiges remain in shadow', async () => {
  const {
    lightLanternIn016,
    setCellarDescentViewIn016,
    moveLanternBeamIn016,
    inspectCellarShelfItemIn016,
    evaluateCellarObjectReveal016,
    advancePortal1LateMorning,
    DOOR_THRESHOLD_STEP_TARGET_016,
    SHELF_ITEM_POSITIONS_016,
  } = await import('./morningsPortal1Late');

  let w = createInitialWorldState();
  w = {
    ...w,
    visit: { ...w.visit, episodeId: '016', phase: 'active' },
    dramaturgia: { ...w.dramaturgia, activeEpisodeId: '016' },
  };
  w = lightLanternIn016(w).world;
  w = setCellarDescentViewIn016(w, 'door_threshold').world;
  w = moveLanternBeamIn016(w, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  assert.equal(w.encounter016.stepsIlluminated, true);

  w = setCellarDescentViewIn016(w, 'cellar_steps').world;
  // Initially beam is near steps (34, 72) — far-wall vestiges remain dimly veiled in shadow
  const shadowedBefore = evaluateCellarObjectReveal016(w.encounter016, 'frasco_medo');
  assert.equal(shadowedBefore.inBeamRange, false);
  assert.equal(shadowedBefore.revealClarity, 0.14);

  // Sweep lantern onto frasco_medo (62, 20)
  const frascoPos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  w = moveLanternBeamIn016(w, frascoPos.x, frascoPos.y).world;
  const litFrasco = evaluateCellarObjectReveal016(w.encounter016, 'frasco_medo');
  assert.equal(litFrasco.inBeamRange, true);
  assert.ok(litFrasco.revealClarity >= 0.9);
  // Far lower-right knife (74, 55) stays dim while beam points at upper-left jar
  const dimKnife = evaluateCellarObjectReveal016(w.encounter016, 'faca_limpa');
  assert.equal(dimKnife.inBeamRange, false);
  assert.ok(dimKnife.revealClarity < 0.4);

  w = inspectCellarShelfItemIn016(w, 'frasco_medo').world;
  assert.deepEqual(w.encounter016.inspectedShelfItems, ['frasco_medo']);

  // Sweeping beam AFTER recognition remains continuously live
  const afterSweep = moveLanternBeamIn016(w, 74, 55);
  assert.equal(afterSweep.changed, true);
  assert.equal(afterSweep.world.encounter016.lanternX, 74);
  assert.equal(afterSweep.world.encounter016.lanternY, 55);

  // 1 vestige suffices for canonical conclusion without pressuring all 4
  const concluded = advancePortal1LateMorning(afterSweep.world, '016', 'c016_concluir');
  assert.equal(concluded.changed, true);
  assert.equal(concluded.world.encounter016.stepId, 'm016_silencio_livre');
});

test('Continuidade Part VIII Item 22: Cup 017 allows free rearrangement with no correct configuration and concludes into Ruptura I passage', async () => {
  const { moveTableObjectIn017, advancePortal1LateMorning } = await import('./morningsPortal1Late');
  let w = createInitialWorldState();
  w = {
    ...w,
    visit: { ...w.visit, episodeId: '017', phase: 'active' },
    dramaturgia: { ...w.dramaturgia, activeEpisodeId: '017' },
  };
  w = moveTableObjectIn017(w, 'sal', 22, 68).world;
  assert.equal(w.portal1.tableReorganizedFreely, true);
  assert.deepEqual(w.encounter017.objectPositions.sal, { x: 22, y: 68 });

  w = advancePortal1LateMorning(w, '017', 'c017_seguir_xicara_marcada').world;
  w = advancePortal1LateMorning(w, '017', 'c017_ouvir_voz_porta').world;
  const done = advancePortal1LateMorning(w, '017', 'c017_concluir');
  assert.equal(done.changed, true);
  assert.equal(done.world.encounter017.stepId, 'm017_silencio_livre');
  assert.equal(done.world.encounter017.bodeCupNudgedOutOfLine, true);
  assert.equal(done.world.encounter017.bodeShiftedAdultChair, true);
});

test('Mecanismos Part II (Cup 002): exact L/G/B/Q perceptual model, 3 light regimes, cloth+angle recognition, and post-discovery continuity', async () => {
  const {
    advanceEncounter002,
    confirmOpticalDiscoveryIn002,
    rotateSpoonIn002,
    setClothCoverageIn002,
  } = await import('./mornings');
  const { enterEpisode } = await import('./dramaturgia');

  let w = enterEpisode(createInitialWorldState(), '002');
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'perguntar_mascara_luz_002').world;
  assert.equal(w.encounter002.stepId, 'm002_explorar_colher');

  // 1. Overexposed initial state (c=0, v=1, theta=-24 = theta0): L=1.0, G=1.0, B=0, Q=0
  const sOver = evaluateLightReflectionStudy002(w, false);
  assert.ok(Math.abs(sOver.luminanceL - 1.0) < 0.002);
  assert.ok(Math.abs(sOver.specularIncidenceG - 1.0) < 0.002);
  assert.equal(sOver.contrastB, 0);
  assert.equal(sOver.spoonLegibilityQ, 0);
  assert.equal(sOver.lightRegime, 'overexposed');
  assert.equal(sOver.isLegibleForDiscovery, false);

  // 2. Intermediate cloth alone (c=0.65, v=1) at peak glare theta0: L=0.467, B=1.0, G=1.0 -> Q=0.50 (< 0.78)
  const clothOnly = setClothCoverageIn002(w, 0.65).world;
  const sClothOnly = evaluateLightReflectionStudy002(clothOnly, false);
  assert.ok(Math.abs(sClothOnly.luminanceL - 0.467) < 0.002);
  assert.equal(sClothOnly.contrastB, 1);
  assert.ok(Math.abs(sClothOnly.spoonLegibilityQ - 0.5) < 0.002);
  assert.equal(sClothOnly.lightRegime, 'legible');
  assert.equal(sClothOnly.isLegibleForDiscovery, false);
  assert.equal(confirmOpticalDiscoveryIn002(clothOnly).changed, false);

  // 3. Rotating spoon off peak glare (+72 deg from -24 -> +48) with intermediate cloth reaches Q >= 0.78
  const legibleWorld = rotateSpoonIn002(clothOnly, 72).world;
  const sLegible = evaluateLightReflectionStudy002(legibleWorld, false);
  assert.ok(sLegible.spoonLegibilityQ >= 0.78, `expected Q >= 0.78, got ${sLegible.spoonLegibilityQ}`);
  assert.equal(sLegible.clothParticipates, true);
  assert.equal(sLegible.isLegibleForDiscovery, true);
  assert.equal(sLegible.coffeeLegibility, 1);
  assert.ok(evaluateLightReflectionStudy002(legibleWorld, true).coffeeLegibility < 0.5);

  // 4. Excessive covering (c=1.0, v=1 -> L=0.18, B=0.2609) & total darkness (c=1.0, v=0 -> L=0.08, B=0) enter too_dark
  const smothered = setClothCoverageIn002(legibleWorld, 1.0).world;
  const sSmothered = evaluateLightReflectionStudy002(smothered, false);
  assert.equal(sSmothered.lightRegime, 'too_dark');
  assert.equal(sSmothered.isLegibleForDiscovery, false);
  assert.ok(Math.abs(sSmothered.luminanceL - 0.18) < 0.002);

  const pitchDark: WorldState = {
    ...smothered,
    tableObjects: { ...smothered.tableObjects, vela: { ...smothered.tableObjects.vela, active: false } },
  };
  const sPitch = evaluateLightReflectionStudy002(pitchDark, false);
  assert.ok(Math.abs(sPitch.luminanceL - 0.08) < 0.002);
  assert.equal(sPitch.contrastB, 0);
  assert.equal(sPitch.spoonLegibilityQ, 0);
  assert.equal(sPitch.lightRegime, 'too_dark');

  // 5. Confirming optical discovery advances m002_explorar_colher -> m002_filtrar_luz cleanly
  const confirmed = confirmOpticalDiscoveryIn002(legibleWorld);
  assert.equal(confirmed.changed, true);
  assert.equal(confirmed.world.encounter002.stepId, 'm002_filtrar_luz');
  assert.equal(confirmed.world.dramaturgia.sceneRuntime.clothStained, true);

  // 6. Post-discovery continuity: optical physics remain live after settled_true without resurrecting forced smile
  const settledWorld: WorldState = {
    ...confirmed.world,
    encounter002: {
      ...confirmed.world.encounter002,
      stepId: 'm002_silencio_livre',
      lampFlickered: true,
      reflectionSmileState: 'settled_true',
      isDwellingInSilence: true,
    },
  };
  const movedClothPost = setClothCoverageIn002(settledWorld, 0.0).world;
  const sPostGlare = evaluateLightReflectionStudy002(movedClothPost, false);
  assert.equal(sPostGlare.contourClarity, 'settled_honest');
  assert.equal(sPostGlare.spoonExpressionPlate, 'settled_calm');
  assert.equal(sPostGlare.lightRegime, 'overexposed');
  assert.equal(sPostGlare.isLegibleForDiscovery, false);
  assert.equal(movedClothPost.encounter002.reflectionSmileState, 'settled_true');
});

test('Mecanismos Part III (Cup 004): depth-aware spatial correspondence, stillness & liquid guards, symmetry, and voluntary refill', async () => {
  const {
    evaluateCup004Correspondence,
    CUP004_MAX_DEPTH_DIFF_STAGE_PX,
  } = await import('./progressiveHintsHelpers');
  const {
    moveSecondCupIn004,
    confirmCup004ComparisonWhenStill,
    getPortal1MorningStep,
    advancePortal1Morning,
  } = await import('./morningsPortal1');
  const { enterEpisode } = await import('./dramaturgia');

  let w = enterEpisode(createInitialWorldState(), '004');
  w = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, x: 440, y: 455, fill: 0.72 },
    },
    encounter004: {
      ...w.encounter004,
      stepId: 'm004_reflexo_traco',
      reflectionPhase: 3,
      secondCupPos: { x: 645, y: 455 },
      cupsCompared: false,
    },
  };

  // 1. Proximity alone with excessive depth misalignment (D > 18 stage px, e.g. dyLogical = 150 -> D = 22.8) MUST NOT confirm
  const depthMisaligned = moveSecondCupIn004(w, 555, 305, { allowStepAdvance: true });
  const evalDepthOff = evaluateCup004Correspondence(depthMisaligned.world, { surfaceStillness: 1 });
  assert.ok(evalDepthOff.depthDiffStagePx > CUP004_MAX_DEPTH_DIFF_STAGE_PX);
  assert.equal(evalDepthOff.inDepthRange, false);
  assert.equal(evalDepthOff.canConfirmComparison, false);
  assert.equal(depthMisaligned.world.encounter004.cupsCompared, false);

  // 2. Aligned depth & proximity while coffee is rippling (surfaceStillness = 0.42 < 0.75) MUST wait for stillness
  const ripplingAligned = moveSecondCupIn004(w, 555, 455, {
    allowStepAdvance: true,
    surfaceStillness: 0.42,
  });
  const evalRippling = evaluateCup004Correspondence(ripplingAligned.world, { surfaceStillness: 0.42 });
  assert.equal(evalRippling.inComparisonRange, true);
  assert.equal(evalRippling.canConfirmComparison, false);
  assert.equal(ripplingAligned.world.encounter004.cupsCompared, false);

  // Once settled (stillness = 1), confirmCup004ComparisonWhenStill confirms identically
  const settledConfirm = confirmCup004ComparisonWhenStill(ripplingAligned.world, {
    allowStepAdvance: true,
  });
  assert.equal(settledConfirm.changed, true);
  assert.equal(settledConfirm.world.encounter004.cupsCompared, true);
  assert.equal(settledConfirm.world.encounter004.stepId, 'm004_comparacao');

  // 3. Empty player cup (fill = 0) NEVER fabricates a shared reflection; offers voluntary Bode refill without forcing drinking
  const emptyCupWorld: WorldState = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, x: 440, y: 455, fill: 0 },
    },
  };
  const evalEmpty = evaluateCup004Correspondence(emptyCupWorld, { surfaceStillness: 1 });
  assert.equal(evalEmpty.hasObservableLiquid, false);
  assert.equal(evalEmpty.canConfirmComparison, false);
  const emptyMove = moveSecondCupIn004(emptyCupWorld, 555, 455, {
    allowStepAdvance: true,
    surfaceStillness: 1,
  });
  assert.equal(emptyMove.world.encounter004.cupsCompared, false);

  const emptyBeat = getPortal1MorningStep(emptyMove.world, '004');
  assert.ok(
    emptyBeat.choices.some((c) => c.id === 'repor_superficie_004'),
    'Empty Cup 004 before comparison must offer voluntary Bode refill choice'
  );
  const refilled = advancePortal1Morning(emptyMove.world, '004', 'repor_superficie_004');
  assert.equal(refilled.changed, true);
  assert.ok(refilled.world.tableObjects.xicara.fill >= 0.5);
  assert.equal(refilled.world.encounter004.sipsTaken, 0);

  // 4. Symmetric confirmation via moveTabletopCupFreely on the OPPOSITE side (player cup moved right of second cup!)
  const swappedStart: WorldState = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, x: 780, y: 455, fill: 0.72 },
    },
    encounter004: {
      ...w.encounter004,
      secondCupPos: { x: 520, y: 455 },
      cupsCompared: false,
    },
  };
  const movedPlayerRightSide = moveTabletopCupFreely(swappedStart, 635, 460, {
    surfaceStillness: 1,
    allowStepAdvance: true,
  });
  assert.equal(movedPlayerRightSide.world.encounter004.cupsCompared, true);
  assert.equal(movedPlayerRightSide.world.encounter004.stepId, 'm004_comparacao');

  // 5. Moving cups apart AFTER discovery preserves cupsCompared and does not regress step
  const separatedAfter = moveSecondCupIn004(movedPlayerRightSide.world, 280, 455, {
    allowStepAdvance: true,
    surfaceStillness: 1,
  });
  assert.equal(separatedAfter.world.encounter004.cupsCompared, true);
  assert.equal(separatedAfter.world.encounter004.stepId, 'm004_comparacao');
});

test('Part IV (Items 19–25): Cup 006 articulated brass mirror enforces independent yaw/pitch soft stops, fixed glass smudge parallax, and generous dual-region recognition', async () => {
  const { enterEpisode } = await import('./dramaturgia');
  const {
    adjustMirrorAxesIn006,
    rotateContrastCupIn006,
  } = await import('./morningsPortal1');
  const {
    clampMirror006Axes,
    evaluateArticulatedMirror006,
    isCup006FullInspectionReady,
    MIRROR006_PITCH_INITIAL,
    MIRROR006_PITCH_MAX,
    MIRROR006_PITCH_MIN,
    MIRROR006_YAW_INITIAL,
    MIRROR006_YAW_MAX,
    MIRROR006_YAW_MIN,
  } = await import('./progressiveHintsHelpers');

  // 1. Soft mechanical limits clamp yaw to [-45, +45] and pitch to [-25, +25]
  const overMax = clampMirror006Axes(120, 80);
  assert.equal(overMax.yawDeg, MIRROR006_YAW_MAX);
  assert.equal(overMax.pitchDeg, MIRROR006_PITCH_MAX);
  assert.equal(overMax.hitYawLimit, 'max');
  assert.equal(overMax.hitPitchLimit, 'max');

  const underMin = clampMirror006Axes(-110, -70);
  assert.equal(underMin.yawDeg, MIRROR006_YAW_MIN);
  assert.equal(underMin.pitchDeg, MIRROR006_PITCH_MIN);
  assert.equal(underMin.hitYawLimit, 'min');
  assert.equal(underMin.hitPitchLimit, 'min');

  // 2. Initial state (-24°, +16°): forehead partially visible, jaw clipped out, smudge fixed on glass
  let w = enterEpisode(createInitialWorldState(), '006');
  assert.equal(w.encounter006.mirrorYawDeg, MIRROR006_YAW_INITIAL);
  assert.equal(w.encounter006.mirrorPitchDeg, MIRROR006_PITCH_INITIAL);
  const initialEval = evaluateArticulatedMirror006({
    yawDeg: MIRROR006_YAW_INITIAL,
    pitchDeg: MIRROR006_PITCH_INITIAL,
    expression: w.encounter006.mirrorExpression,
  });
  assert.equal(initialEval.foreheadVisible, true);
  assert.equal(initialEval.jawVisible, false);
  assert.equal(initialEval.bothRegionsObservable, false);
  assert.equal(initialEval.perspective, 'serene_forehead');

  // 3. Swiveling base alone (yaw -> 0°, pitch still +16°) shifts reflection laterally relative to FIXED smudge,
  //    but jaw remains clipped below rim until frame is also tilted down
  const swiveledOnly = adjustMirrorAxesIn006(w, { deltaYawDeg: 24, deltaPitchDeg: 0 });
  assert.equal(swiveledOnly.world.encounter006.mirrorYawDeg, 0);
  assert.equal(swiveledOnly.world.encounter006.mirrorPitchDeg, MIRROR006_PITCH_INITIAL);
  assert.equal(swiveledOnly.world.encounter006.mirrorJawObserved, false);
  const swivelEval = evaluateArticulatedMirror006({
    yawDeg: 0,
    pitchDeg: MIRROR006_PITCH_INITIAL,
    expression: swiveledOnly.world.encounter006.mirrorExpression,
  });
  assert.equal(swivelEval.smudgeFixedX, initialEval.smudgeFixedX, 'Tarnish smudge stays fixed on the glass');
  assert.equal(swivelEval.smudgeFixedY, initialEval.smudgeFixedY, 'Tarnish smudge stays fixed on the glass');
  assert.notEqual(
    swivelEval.smudgeRelativeOffsetX,
    initialEval.smudgeRelativeOffsetX,
    'Reflected face moves laterally relative to the fixed smudge'
  );
  assert.equal(swivelEval.bothRegionsObservable, false);

  // 4. Tilting frame down into the generous recognition region (yaw = +8°, pitch = -4° -> within |yaw|<=12 & |pitch-(-6)|<=10)
  //    reveals BOTH serene forehead and clenched jaw simultaneously and records mirrorJawObserved
  const aligned = adjustMirrorAxesIn006(swiveledOnly.world, { deltaYawDeg: 8, deltaPitchDeg: -20 });
  assert.equal(aligned.world.encounter006.mirrorYawDeg, 8);
  assert.equal(aligned.world.encounter006.mirrorPitchDeg, -4);
  assert.equal(aligned.world.encounter006.mirrorJawObserved, true);
  const alignedEval = evaluateArticulatedMirror006({
    yawDeg: 8,
    pitchDeg: -4,
    expression: aligned.world.encounter006.mirrorExpression,
  });
  assert.equal(alignedEval.bothRegionsObservable, true);
  assert.equal(alignedEval.perspective, 'tense_jaw');

  // 5. Inspecting contrast cup independently satisfies isCup006FullInspectionReady even if mirror is later turned away
  let withCup = rotateContrastCupIn006(aligned.world, 95).world;
  withCup = rotateContrastCupIn006(withCup, 90).world;
  assert.equal(isCup006FullInspectionReady(withCup.encounter006).allComplementarySurfacesSeen, true);
  const turnedAwayLater = adjustMirrorAxesIn006(withCup, { deltaYawDeg: -35, deltaPitchDeg: 22 }).world;
  assert.equal(
    isCup006FullInspectionReady(turnedAwayLater.encounter006).allComplementarySurfacesSeen,
    true,
    'Cup 006 must never require maintaining an exact simultaneous cup+mirror combo after discovery'
  );
});

test('Part V (Items 26–37): Cup 007 containment lock obeys real key-tip engagement, coupled K/Limite/Aefetivo/R formulas, both discovery orders, immovable batente, and coherent retreat', async () => {
  const { enterEpisode } = await import('./dramaturgia');
  const {
    evaluateContainmentLock007,
    evaluateKeyTipEngagement007,
    LOCK007_KEY_MAX_DEG,
    LOCK007_KEYHOLE_POS,
    LOCK007_KEY_TIP_OFFSET_FROM_BOW,
  } = await import('./lockMechanism007');
  const {
    advancePortal1Morning,
    stepSpatialStageIn007,
    toggleBlackLidIn007,
    updateContainmentLockIn007,
  } = await import('./morningsPortal1');

  // 1. Key-tip engagement rejects bow-only hovering over keyhole, accepts real key bit/tip inside catch radius
  const bowOverKeyhole = evaluateKeyTipEngagement007({
    x: LOCK007_KEYHOLE_POS.x,
    y: LOCK007_KEYHOLE_POS.y,
  });
  assert.equal(
    bowOverKeyhole.withinEngageRadius,
    false,
    'Hovering the key bow over the keyhole must NOT falsely engage while the real tip is 76px away'
  );
  const tipOverKeyhole = evaluateKeyTipEngagement007({
    x: LOCK007_KEYHOLE_POS.x - LOCK007_KEY_TIP_OFFSET_FROM_BOW.dx,
    y: LOCK007_KEYHOLE_POS.y - LOCK007_KEY_TIP_OFFSET_FROM_BOW.dy,
  });
  assert.equal(tipOverKeyhole.withinEngageRadius, true);
  assert.equal(tipOverKeyhole.distancePx, 0);

  // 2. Exact mathematical kinematics: K = angle/65, Limite = 0.20 + 0.80*K, Aefetivo = min(A, Limite), R = K*Aefetivo
  const beforeKey = evaluateContainmentLock007({ keyEngaged: false, keyAngleDeg: 65, leverIntent: 1 });
  assert.equal(beforeKey.K, 0);
  assert.equal(beforeKey.leverLimit, 0.2);
  assert.equal(beforeKey.Aefetivo, 0.2);
  assert.equal(beforeKey.leverHittingLimit, true);
  assert.equal(beforeKey.R, 0);
  assert.equal(beforeKey.stopRevealed, false);
  assert.equal(beforeKey.doorRemainsClosed, true);

  const halfKey = evaluateContainmentLock007({ keyEngaged: true, keyAngleDeg: 32.5, leverIntent: 1 });
  assert.equal(halfKey.K, 0.5);
  assert.equal(halfKey.leverLimit, 0.6);
  assert.equal(halfKey.Aefetivo, 0.6);
  assert.equal(halfKey.R, 0.3);
  assert.equal(halfKey.stopRevealed, false);

  const fullReveal = evaluateContainmentLock007({
    keyEngaged: true,
    keyAngleDeg: LOCK007_KEY_MAX_DEG,
    leverIntent: 0.9,
  });
  assert.equal(fullReveal.K, 1);
  assert.equal(fullReveal.leverLimit, 1);
  assert.equal(fullReveal.Aefetivo, 0.9);
  assert.equal(fullReveal.R, 0.9);
  assert.equal(fullReveal.stopRevealed, true);
  assert.equal(fullReveal.boltPressedAgainstStop, true);
  assert.equal(fullReveal.doorRemainsClosed, true);

  // Prepare Cup 007 authentically through lid removal -> dark steam -> rusty key -> cellar_threshold
  let base007 = enterEpisode(createInitialWorldState(), '007');
  base007 = toggleBlackLidIn007(base007, { allowStepAdvance: true }).world;
  base007 = advancePortal1Morning(base007, '007', 'receber_chave_007').world;
  base007 = advancePortal1Morning(base007, '007', 'tocar_chave_e_ir_007').world;
  base007 = stepSpatialStageIn007(base007, 'cellar_threshold').world;
  base007 = advancePortal1Morning(base007, '007', 'reconhecer_limiar_007').world;

  // 3. Discovery Order A: Lever FIRST -> hits 20% limit -> engage & turn key -> lever range opens -> stop revealed
  let orderA = updateContainmentLockIn007(base007, { type: 'move_lever', intent: 0.95 }).world;
  assert.equal(orderA.encounter007.lockStopObserved, false);
  orderA = updateContainmentLockIn007(orderA, { type: 'engage_key' }).world;
  orderA = updateContainmentLockIn007(orderA, { type: 'turn_key', angleDeg: 65 }).world;
  assert.equal(
    orderA.encounter007.lockStopObserved,
    true,
    'Lever-first followed by turning key to 65° must slide inspection cover open and reveal the immovable stop'
  );
  assert.equal(orderA.encounter007.spatialStage, 'cellar_threshold', 'Player remains at door to see the revealed batente');

  // 4. Discovery Order B: Key FIRST -> stays seated when released -> pull lever -> stop revealed
  let orderB = updateContainmentLockIn007(base007, { type: 'engage_key' }).world;
  orderB = updateContainmentLockIn007(orderB, { type: 'turn_key', angleDeg: 65 }).world;
  assert.equal(orderB.encounter007.lockKeyEngaged, true);
  assert.equal(orderB.encounter007.lockKeyAngleDeg, 65);
  assert.equal(orderB.encounter007.lockStopObserved, false);
  orderB = updateContainmentLockIn007(orderB, { type: 'move_lever', intent: 0.9 }).world;
  assert.equal(orderB.encounter007.lockStopObserved, true);

  // 5. Retreating cleanly withdraws key, resets lever/cover, and keeps recuar_limiar_007 100% legitimate without lock investigation
  const retreatedMid = stepSpatialStageIn007(
    updateContainmentLockIn007(base007, { type: 'engage_key' }).world,
    'table'
  ).world;
  assert.equal(retreatedMid.encounter007.lockKeyEngaged, false);
  assert.equal(retreatedMid.encounter007.lockKeyAngleDeg, 0);
  assert.equal(retreatedMid.encounter007.lockLeverIntent, 0);

  const steppedBack = advancePortal1Morning(base007, '007', 'recuar_limiar_007').world;
  assert.equal(steppedBack.encounter007.outcome, 'stepped_back');
  assert.equal(steppedBack.portal1.cellarKeyTurned, false);
  assert.equal(steppedBack.encounter007.lockKeyEngaged, false);
});

test('Part VII (Item 42): Cup 013 spoon drop decision evaluates effective spoon bowl point over cup/sugar opening and rejects handle-only proximity', async () => {
  const {
    computeCup013SpoonBowlPos,
    resolveCup013PostBellDropDecision,
  } = await import('./morningsPortal1Late');

  // Bowl offset at -18° shifts left and slightly down from spoon element center
  const centerOverCup = { x: 61, y: 69.5 };
  const bowlOverCup = computeCup013SpoonBowlPos(centerOverCup, -18);
  assert.ok(bowlOverCup.x < centerOverCup.x, 'Spoon bowl sits left of the spoon center/handle');
  assert.ok(bowlOverCup.y > centerOverCup.y, 'Spoon bowl sits lower than the angled handle');
  assert.equal(resolveCup013PostBellDropDecision(centerOverCup, { x: 60, y: 72.2 }, -18), 'used_later');

  // Handle hovering near cup rim while spoon bowl is clearly outside cup opening (far right/up) must NOT trigger sweetening
  const handleNearCupOnly = { x: 69.5, y: 66 };
  const bowlOutside = computeCup013SpoonBowlPos(handleNearCupOnly, -18);
  assert.ok(Math.hypot(bowlOutside.x - 60, bowlOutside.y - 70.8) > 7.6);
  assert.equal(resolveCup013PostBellDropDecision(handleNearCupOnly, { x: 60, y: 72.2 }, -18), null);

  // Returning spoon bowl over sugar bowl opening cleanly sets it down and preserves sugar
  assert.equal(resolveCup013PostBellDropDecision({ x: 52.5, y: 64 }, { x: 60, y: 72.2 }, -18), 'set_down');
});





