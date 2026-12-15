import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeAudio } from './audio';
import { advanceEncounter001, getEncounter001Step, moveCupInEncounter001 } from './encounter001';
import {
  buildDialogueUnits,
  canUseFreeKettleService,
  loadSugarOntoSpoon,
  mergePendingDialogueUnits,
  moveHeldKettle,
  moveTabletopCupFreely,
  pickUpKettle,
  setDownKettle,
  settleTabletopCup,
  stepFreeKettlePour,
  sweetenFreeCoffeeOnTable,
  tiltKettleForPour,
  useSpoonOnCup,
} from './livingWorld';
import {
  beginManipulationGesture,
  checkAreaOverlap,
  completeManipulationGesture,
  CUP005_NAPKIN_SIZE,
  CUP005_STAIN_RECT,
  CUP007_LID_DETACH_THRESHOLD,
  rectFromCenter,
  updateManipulationGesture,
} from './manipulationGrammar';
import { setClothCoverageIn002 } from './mornings';
import {
  advanceCatTrajectory004,
  advancePortal1Morning,
  advanceSpatialWalkIn007,
  getPortal1MorningStep,
  moveBlackLidIn007,
  moveSecondCupIn004,
  Portal1MorningId,
  resolveCup006VinylAudioAction,
  wipeChalkRegionIn005,
  wipeStickySugarIn005,
} from './morningsPortal1';
import { createInitialWorldState, hydrateWorldState } from './storage';
import { WorldState } from './types';

function enterPortal1Morning(base: WorldState, id: Portal1MorningId): WorldState {
  return {
    ...base,
    tableObjects: {
      ...base.tableObjects,
      xicara: { ...base.tableObjects.xicara, fill: 0.85, heat: 0.82 },
    },
    dramaturgia: {
      ...base.dramaturgia,
      activeEpisodeId: id,
    },
    visit: {
      ...base.visit,
      episodeId: id,
      phase: 'active',
    },
  };
}

function advanceFirstChoice(world: WorldState, id: Portal1MorningId): WorldState {
  const step = getPortal1MorningStep(world, id);
  assert.ok(step.choices.length > 0, `Expected at least 1 choice at ${id}:${step.stepId}`);
  return advancePortal1Morning(world, id, step.choices[0].id).world;
}

test('§1: shared manipulation grammar separates drag progress from definitive commit and emits max 1 cup ring per continuous drag', () => {
  const gesture = beginManipulationGesture('xicara', { x: 415, y: 455 });
  const moved = updateManipulationGesture(
    gesture,
    { x: 480, y: 470 },
    { width: 96, height: 96 },
    [],
    () => 'reposition'
  );
  assert.equal(moved.hasDragged, true);
  assert.equal(moved.materialCommittedInDrag, false);
  const done = completeManipulationGesture(moved);
  assert.equal(done.gesture.phase, 'committed');
  assert.equal(done.wasDrag, true);

  // 8 consecutive pointermove updates while dragging cup in morning encounter -> AT MOST 1 coffee ring!
  let w = createInitialWorldState();
  w.tableObjects.xicara.fill = 0.85;
  w.tableObjects.xicara.heat = 0.85;
  const originX = w.tableObjects.xicara.x;
  const originY = w.tableObjects.xicara.y;
  for (let i = 1; i <= 8; i++) {
    w = moveTabletopCupFreely(w, originX + i * 24, originY + i * 6).world;
  }
  assert.equal(w.coffeeRings.length, 1);
  assert.equal(w.coffeeRings[0].x, originX);
  assert.equal(w.coffeeRings[0].y, originY);
  assert.equal(w.tableObjects.xicara.liftedInDrag, true);

  // Settling the cup and dragging again from the new resting spot leaves a 2nd ring at the new origin
  w = settleTabletopCup(w);
  assert.equal(w.tableObjects.xicara.liftedInDrag, false);
  const secondOriginX = w.tableObjects.xicara.x;
  const secondOriginY = w.tableObjects.xicara.y;
  for (let i = 1; i <= 5; i++) {
    w = moveTabletopCupFreely(w, secondOriginX - i * 22, secondOriginY + i * 5).world;
  }
  assert.equal(w.coffeeRings.length, 2);
  assert.equal(w.coffeeRings[1].x, secondOriginX);
  assert.equal(w.coffeeRings[1].y, secondOriginY);

  // Same single-ring rule in Encounter 001
  let w001 = createInitialWorldState();
  w001.tableObjects.xicara.fill = 0.9;
  for (let i = 1; i <= 8; i++) {
    w001 = moveCupInEncounter001(w001, 415 + i * 20, 455 + i * 4).world;
  }
  assert.equal(w001.coffeeRings.length, 1);
  w001 = settleTabletopCup(w001);
  assert.equal(w001.tableObjects.xicara.liftedInDrag, false);
});

test('§3: Cup 002 early cloth drag does not alter narrative filter/stain flags prematurely', () => {
  const w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '002';
  w.encounter002.stepId = 'm002_chegada';

  const early = setClothCoverageIn002(w, 0.85, { allowStepAdvance: true });
  assert.equal(early.world.encounter002.clothOnLamp, false);
  assert.equal(early.world.encounter002.hadFilteredLamp, false);
  assert.equal(early.world.dramaturgia.sceneRuntime.scene002GlareFiltered, false);
  assert.equal(early.world.dramaturgia.sceneRuntime.clothStained, false);
});

test('§6 (Criterion 1): Cup 005 napkin dragged outside the stain does not alter the stain; overlapping stain smears & tears', () => {
  const w = enterPortal1Morning(createInitialWorldState(), '005');
  assert.equal(w.encounter005.sugarMessState, 'spilled');
  assert.equal(w.encounter005.napkinState, 'intact');

  // Dragging far away from CUP005_STAIN_RECT (430..590, 420..540)
  const outsidePos = { x: 220, y: 240 };
  const overlapOut = checkAreaOverlap(
    rectFromCenter(outsidePos.x, outsidePos.y, CUP005_NAPKIN_SIZE.width, CUP005_NAPKIN_SIZE.height),
    CUP005_STAIN_RECT
  );
  assert.equal(overlapOut.overlapping, false);

  const missed = wipeStickySugarIn005(w, { napkinPos: outsidePos, allowStepAdvance: true });
  assert.equal(missed.changed, false);
  assert.equal(missed.world.encounter005.sugarMessState, 'spilled');
  assert.equal(missed.world.encounter005.napkinState, 'intact');
  assert.equal(missed.world.encounter005.sugarWipeProgress ?? 0, 0);

  // Dragging directly over the stain progresses wiping -> smears -> tears napkin
  let curr = missed.world;
  for (let i = 0; i < 6; i++) {
    curr = wipeStickySugarIn005(curr, {
      napkinPos: { x: 470 + i * 16, y: 475 },
      allowStepAdvance: true,
    }).world;
  }
  assert.equal(curr.encounter005.sugarMessState, 'spread_sticky');
  assert.equal(curr.encounter005.napkinState, 'torn_sticky');
});

test('§6 (Criterion 2): Cup 005 chalkboard blocks premature erasing, erases only touched segments, and enforces literary order', () => {
  let w = enterPortal1Morning(createInitialWorldState(), '005');
  // Premature erasing blocked on m005_chegada
  const premature1 = wipeChalkRegionIn005(w, 'minor', 0, { allowStepAdvance: true });
  assert.equal(premature1.changed, false);
  assert.equal(premature1.world.encounter005.chalkStage, 'full_inscription');

  // Advance cleanly to m005_quadro_sim
  w = advanceFirstChoice(w, '005'); // -> m005_mancha_guardanapo
  const premature2 = wipeChalkRegionIn005(w, 'minor', 0, { allowStepAdvance: true });
  assert.equal(premature2.changed, false);

  w = advanceFirstChoice(w, '005'); // -> m005_quadro_sim
  assert.equal(w.encounter005.stepId, 'm005_quadro_sim');

  // Attempting to erase main ("Sim.") before minor is blocked
  const wrongOrder = wipeChalkRegionIn005(w, 'main', 1, { allowStepAdvance: true });
  assert.equal(wrongOrder.changed, false);
  assert.equal(wrongOrder.world.encounter005.chalkStage, 'full_inscription');

  // Single short touch (1 segment) does NOT erase the entire minor line!
  const oneSeg = wipeChalkRegionIn005(w, 'minor', 0, { allowStepAdvance: true });
  assert.equal(oneSeg.changed, true);
  assert.equal(oneSeg.world.encounter005.chalkStage, 'full_inscription');
  assert.equal(oneSeg.world.encounter005.chalkMaskMinor?.[0], true);
  assert.equal(oneSeg.world.encounter005.chalkMaskMinor?.[3], false);

  // Touching across the minor line completes minor_erased
  let curr = oneSeg.world;
  for (let seg = 1; seg <= 4; seg++) {
    curr = wipeChalkRegionIn005(curr, 'minor', seg, { allowStepAdvance: true }).world;
  }
  assert.equal(curr.encounter005.chalkStage, 'minor_erased');

  // Now touching across main ("Sim.") progressively completes erased
  const oneMain = wipeChalkRegionIn005(curr, 'main', 0, { allowStepAdvance: true });
  assert.equal(oneMain.world.encounter005.chalkStage, 'minor_erased');
  curr = oneMain.world;
  for (let seg = 1; seg <= 4; seg++) {
    curr = wipeChalkRegionIn005(curr, 'main', seg, { allowStepAdvance: true }).world;
  }
  assert.equal(curr.encounter005.chalkStage, 'erased');
});

test('§7 (Criterion 12): Cup 006 gramophone provides recognizable vintage musical phrase & state-driven crack-only stylus lift', () => {
  const spec = cafeAudio.getVinylGroovePhraseSpec();
  assert.ok(spec.notes.length >= 6);
  assert.equal(spec.cycleDurationMs, 2400);

  const w = enterPortal1Morning(createInitialWorldState(), '006');
  const initialEnc = w.encounter006;
  assert.equal(initialEnc.vinylScratchActive, true);

  // Active in 006 -> start
  const activeAction = resolveCup006VinylAudioAction(initialEnc, initialEnc, {
    activeEpisodeId: '006',
    paused: false,
    muted: false,
  });
  assert.equal(activeAction, 'start');

  // Pause -> stops with 'stop_pause' (NEVER 'stop_crack')
  const pauseAction = resolveCup006VinylAudioAction(initialEnc, initialEnc, {
    activeEpisodeId: '006',
    paused: true,
    muted: false,
  });
  assert.equal(pauseAction, 'stop_pause');

  // Mute -> stops with 'stop_pause' (NEVER 'stop_crack'); leaving episode -> 'stop_cleanup'
  const muteAction = resolveCup006VinylAudioAction(initialEnc, initialEnc, {
    activeEpisodeId: '006',
    paused: false,
    muted: true,
  });
  assert.equal(muteAction, 'stop_pause');
  const leaveAction = resolveCup006VinylAudioAction(initialEnc, initialEnc, {
    activeEpisodeId: '007',
    paused: false,
    muted: false,
  });
  assert.equal(leaveAction, 'stop_cleanup');

  // Narrative hairline crack transition (hairlineCrackHeard: false -> true) -> 'stop_crack'
  const crackedEnc = {
    ...initialEnc,
    hairlineCrackHeard: true,
    vinylScratchActive: false,
  };
  const crackAction = resolveCup006VinylAudioAction(initialEnc, crackedEnc, {
    activeEpisodeId: '006',
    paused: false,
    muted: false,
  });
  assert.equal(crackAction, 'stop_crack');

  // Subsequent renders after crack already heard -> 'stop_cleanup' (no duplicate crack SFX!)
  const postCrackAction = resolveCup006VinylAudioAction(crackedEnc, crackedEnc, {
    activeEpisodeId: '006',
    paused: false,
    muted: false,
  });
  assert.equal(postCrackAction, 'stop_cleanup');
});

test('§8 (Criterion 8): Cup 004 black cat traverses 5 autonomous trajectory stages & second cup drags independently', () => {
  let w = enterPortal1Morning(createInitialWorldState(), '004');
  w = advanceFirstChoice(w, '004'); // m004_chegada -> m004_pires_gato
  assert.equal(w.encounter004.catState, 'sniffing_saucer');
  assert.equal(w.encounter004.catTrajectoryPhase, 'entering');

  w = advanceCatTrajectory004(w).world;
  assert.equal(w.encounter004.catTrajectoryPhase, 'approaching_saucer');
  w = advanceCatTrajectory004(w).world;
  assert.equal(w.encounter004.catTrajectoryPhase, 'sniffing_saucer');

  // Advance to the reflection beat where cat leaves saucer and curls under table
  w = advanceFirstChoice(w, '004'); // m004_pires_gato -> m004_reflexo_desprezo
  w = advanceFirstChoice(w, '004'); // m004_reflexo_desprezo -> m004_reflexo_inveja
  assert.equal(w.encounter004.catState, 'curled_under_table');
  assert.equal(w.encounter004.catTrajectoryPhase, 'leaving_saucer');
  w = advanceCatTrajectory004(w).world;
  assert.equal(w.encounter004.catTrajectoryPhase, 'curled_under_table');

  // Independent second cup drag updates secondCupPos without moving player's cup or overlapping saucers
  const origPlayerX = w.tableObjects.xicara.x;
  const movedCup2 = moveSecondCupIn004(w, origPlayerX + 260, w.tableObjects.xicara.y + 10);
  assert.equal(movedCup2.changed, true);
  assert.equal(movedCup2.world.encounter004.secondCupPos?.x, origPlayerX + 260);
  assert.equal(movedCup2.world.tableObjects.xicara.x, origPlayerX);
});

test('§9 (Criteria 3 & 9): Cup 007 black lid rejects displacements < 54 and conventional walk traverses all 3 spatial framings', () => {
  let w = enterPortal1Morning(createInitialWorldState(), '007');
  const cupX = w.tableObjects.xicara.x;
  const cupY = w.tableObjects.xicara.y;

  // Small jitter < 54 keeps lid firmly on the cup
  const smallDrag = moveBlackLidIn007(w, cupX + 32, cupY + 12, { allowStepAdvance: true });
  assert.equal(smallDrag.changed, false);
  assert.equal(smallDrag.world.encounter007.blackLidOnCup, true);

  // Displacement >= 54 detaches lid cleanly
  const fullDrag = moveBlackLidIn007(w, cupX + CUP007_LID_DETACH_THRESHOLD + 24, cupY, {
    allowStepAdvance: true,
  });
  assert.equal(fullDrag.changed, true);
  assert.equal(fullDrag.world.encounter007.blackLidOnCup, false);

  // Conventional narrative walk traverses table -> hall_mid -> cellar_threshold automatically
  w = fullDrag.world;
  // Advance to m007_chave_enferrujada, then walk to door
  while (w.encounter007.stepId !== 'm007_chave_enferrujada') {
    w = advanceFirstChoice(w, '007');
  }
  assert.equal(w.encounter007.spatialStage ?? 'table', 'table');
  w = advanceFirstChoice(w, '007'); // caminhar_limiar_007 / tocar_chave_e_ir_007
  assert.equal(w.encounter007.spatialStage, 'hall_mid');
  assert.equal(w.encounter007.spatialWalkTarget, 'cellar_threshold');

  const arrived = advanceSpatialWalkIn007(w);
  assert.equal(arrived.changed, true);
  assert.equal(arrived.world.encounter007.spatialStage, 'cellar_threshold');
  assert.equal(arrived.world.encounter007.spatialZone, 'cellar_threshold');
  assert.equal(arrived.world.encounter007.spatialWalkTarget, null);
});

test('§10 (Criteria 4 & 5): Cup 008 sweetening is unified across all 3 paths & spoon supports repeatable sugar loading and empty stirring', () => {
  const reachSugarArrival = (): WorldState => {
    let w = enterPortal1Morning(createInitialWorldState(), '008');
    while (w.encounter008.stepId !== 'm008_acucareiro_chega') {
      w = advanceFirstChoice(w, '008');
    }
    assert.equal(w.encounter008.sugarBowlArrived, true);
    return w;
  };

  // Path 1: Dialogue choice adocar_agora_008
  const viaDialogue = advancePortal1Morning(reachSugarArrival(), '008', 'adocar_agora_008').world;

  // Path 2: Free tabletop sweetening
  const viaFree = sweetenFreeCoffeeOnTable(reachSugarArrival()).world;

  // Path 3: Load spoon from sugar bowl -> transfer to cup
  let viaSpoon = reachSugarArrival();
  viaSpoon = loadSugarOntoSpoon(viaSpoon).world;
  assert.equal(viaSpoon.tableObjects.colher.spoonHasSugar, true);
  const transferRes = useSpoonOnCup(viaSpoon, { allowStepAdvance: true });
  viaSpoon = transferRes.world;
  assert.equal(transferRes.action, 'sweetened');
  assert.equal(viaSpoon.tableObjects.colher.spoonHasSugar, false);

  // All 3 paths produce identical material + narrative consequences!
  for (const state of [viaDialogue, viaFree, viaSpoon]) {
    assert.equal(state.tableObjects.xicara.sugarScoops, 1);
    assert.equal(state.tableObjects.xicara.stirred, false);
    assert.equal(state.encounter008.sugarScoopsAdded, 1);
    assert.equal(state.encounter008.sweetenerChoice, 'sweetened');
    assert.equal(state.dramaturgia.sugarSweetenedAfter, true);
    assert.equal(state.dramaturgia.sceneRuntime.scene008SweetenerChoice, 'sweetened');
  }

  // Repeatable sugar loading: load again -> transfer again -> 2 scoops!
  viaSpoon = loadSugarOntoSpoon(viaSpoon).world;
  assert.equal(viaSpoon.tableObjects.colher.spoonHasSugar, true);
  viaSpoon = useSpoonOnCup(viaSpoon).world;
  assert.equal(viaSpoon.tableObjects.xicara.sugarScoops, 2);
  assert.equal(viaSpoon.encounter008.sugarScoopsAdded, 2);
  assert.equal(viaSpoon.tableObjects.colher.spoonHasSugar, false);

  // Empty spoon ALWAYS stirs (both before any sugar and after 2 scoops!)
  const emptyBeforeSugar = useSpoonOnCup(reachSugarArrival());
  assert.equal(emptyBeforeSugar.action, 'stirred');
  assert.equal(emptyBeforeSugar.world.tableObjects.xicara.stirred, true);
  assert.equal(emptyBeforeSugar.world.encounter008.stirCount, 1);

  const emptyAfterSugar = useSpoonOnCup(viaSpoon);
  assert.equal(emptyAfterSugar.action, 'stirred');
  assert.equal(emptyAfterSugar.world.tableObjects.xicara.stirred, true);
  assert.equal(emptyAfterSugar.world.encounter008.stirCount, 1);
});

test('§11 (Criterion 6): Optional free kettle service conserves real liquid, auto-stops at full/empty, never fabricates coffee, and respects Bode-owned pours', () => {
  // Blocked in Cup 001 before Bode serves the first coffee
  let w001 = createInitialWorldState();
  assert.equal(canUseFreeKettleService(w001), false);
  for (let guard = 0; guard < 8 && !w001.encounter001.coffeeServedInEncounter; guard++) {
    const step001 = getEncounter001Step(w001);
    w001 = advanceEncounter001(w001, step001.choices[0].id).world;
  }
  assert.equal(w001.encounter001.coffeeServedInEncounter, true);
  assert.equal(canUseFreeKettleService(w001), true);

  // Blocked in Cup 007 while black lid covers cup
  const w007 = enterPortal1Morning(createInitialWorldState(), '007');
  assert.equal(canUseFreeKettleService(w007), false);

  // Blocked in Cup 009 before Bode's silent iron-kettle pour
  const w009 = enterPortal1Morning(createInitialWorldState(), '009');
  assert.equal(canUseFreeKettleService(w009), false);

  // Full volume-conserving kettle pour loop in Cup 002
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '002';
  w.tableObjects.xicara.fill = 0.2;
  w.tableObjects.bule.fill = 0.55;
  const initialTotalLiquid = w.tableObjects.xicara.fill + w.tableObjects.bule.fill;

  w = pickUpKettle(w).world;
  assert.equal(w.kettleService?.phase, 'held');

  // Moving spout away from cup cannot pour
  w = moveHeldKettle(w, 800, 200).world;
  assert.equal(w.kettleService?.overCup, false);
  assert.equal(tiltKettleForPour(w, true).pouring, false);

  // Position spout over cup and tilt -> progressive volume-conserving transfer
  const cupX = w.tableObjects.xicara.x;
  const cupY = w.tableObjects.xicara.y;
  w = moveHeldKettle(w, cupX + 56, cupY - 36).world;
  assert.equal(w.kettleService?.overCup, true);
  w = tiltKettleForPour(w, true).world;
  assert.equal(w.kettleService?.phase, 'pouring');

  // Pour until kettle runs empty (0.55 liquid at 0.34/s -> ~1.62s -> 10 ticks of 0.2s)
  for (let i = 0; i < 10; i++) {
    w = stepFreeKettlePour(w, 0.2).world;
  }
  assert.ok(Math.abs(w.tableObjects.xicara.fill + w.tableObjects.bule.fill - initialTotalLiquid) < 0.001);
  assert.equal(w.tableObjects.bule.fill, 0);
  assert.equal(w.kettleService?.phase, 'held');

  // Attempting to pour again from an empty kettle NEVER fabricates coffee!
  const beforeEmptyAttempt = w.tableObjects.xicara.fill;
  const emptyAttempt = stepFreeKettlePour(w, 0.2);
  assert.equal(emptyAttempt.transferred, 0);
  assert.equal(emptyAttempt.world.tableObjects.xicara.fill, beforeEmptyAttempt);

  // Refilled kettle pouring into nearly full cup stops automatically at full (<= 1.0)
  w.tableObjects.bule.fill = 0.8;
  w.tableObjects.xicara.fill = 0.85;
  w = tiltKettleForPour(w, true).world;
  const total2 = w.tableObjects.xicara.fill + w.tableObjects.bule.fill;
  for (let i = 0; i < 6; i++) {
    w = stepFreeKettlePour(w, 0.2).world;
  }
  assert.ok(w.tableObjects.xicara.fill <= 1.0001 && w.tableObjects.xicara.fill >= 0.99);
  assert.ok(Math.abs(w.tableObjects.xicara.fill + w.tableObjects.bule.fill - total2) < 0.001);
  assert.equal(w.kettleService?.phase, 'held');

  w = setDownKettle(w);
  assert.equal(w.kettleService?.phase, 'resting');
});

test('§2 (Criterion 10): dialogue groups consecutive same-speaker turns and preserves pending unread lines across material updates', () => {
  const units = buildDialogueUnits({
    stepId: 'test_group',
    speaker: 'O Bode',
    lines: [
      'Primeira linha curta.',
      'Segunda linha do mesmo interlocutor.',
      'Resposta minha.',
    ],
    lineSpeakers: ['bode', 'bode', 'protagonist'],
  });
  // Consecutive same-speaker lines grouped cleanly into 1 unit + 1 protagonist unit = 2
  assert.equal(units.length, 2);
  assert.match(units[0].text, /Primeira linha curta\.\nSegunda linha do mesmo interlocutor\./);
  assert.equal(units[1].speakerRole, 'protagonist');

  // Pending unread lines stay queued ahead of newly incoming step lines
  const prevUnits = [
    {
      id: 'u1',
      speakerRole: 'bode' as const,
      speakerLabel: 'O Bode',
      text: 'Fala já lida.',
      isSensoryContext: false,
    },
    {
      id: 'u2',
      speakerRole: 'bode' as const,
      speakerLabel: 'O Bode',
      text: 'Fala pendente ainda não lida.',
      isSensoryContext: false,
    },
  ];
  const incomingUnits = [
    {
      id: 'u3',
      speakerRole: 'narrator' as const,
      speakerLabel: 'Na mesa',
      text: 'O vapor sobe devagar da xícara.',
      isSensoryContext: true,
    },
  ];
  const merged = mergePendingDialogueUnits(prevUnits, 0, true, incomingUnits);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].text, 'Fala pendente ainda não lida.');
  assert.equal(merged[1].text, 'O vapor sobe devagar da xícara.');
});

test('Hydration clears transient liftedInDrag and kettleService states on reload', () => {
  const w = createInitialWorldState();
  w.tableObjects.xicara.liftedInDrag = true;
  w.kettleService = { phase: 'pouring', x: 450, y: 400, overCup: true, tiltDeg: 36 };
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(w)));
  assert.equal(hydrated.tableObjects.xicara.liftedInDrag, false);
  assert.equal(hydrated.kettleService, undefined);
});
