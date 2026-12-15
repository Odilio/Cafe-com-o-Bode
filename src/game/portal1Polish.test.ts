import assert from 'node:assert/strict';
import test from 'node:test';
import { getAnatomiaUnveiling, isAnatomiaUnveilingUnlocked } from './anatomiaInvisivel';
import { ASSETS } from './assets';
import {
  applyEpisodeAction,
  canEnterRuptura1Chamber,
  concludeEpisode,
  enterEpisode,
  getEpisodeImplementationStatus,
} from './dramaturgia';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
} from './encounter001';
import {
  advanceChalkboardEraseIn003,
  advanceEncounter002,
  advanceEncounter003,
  getEncounter002Step,
  getEncounter003Step,
} from './mornings';
import { advancePortal1Morning } from './morningsPortal1';
import {
  advanceAnimalDrinkingIn011,
  advancePortal1LateMorning,
  chooseSugarAfterNoIn013,
  cutCordWithCleanKnifeIn015,
  finishBodeKnifeCleanupIn015,
  getPortal1LateMorningStep,
  inspectCellarShelfItemIn016,
  lightLanternIn016,
  moveCupFreelyAfterCutIn015,
  moveCupToSaltBoundaryIn012,
  moveLanternBeamIn016,
  placeCleanClothIn011,
  placeWaterBowlIn011,
  ringBrassBellIn013,
  DOOR_THRESHOLD_STEP_TARGET_016,
  setCellarDescentViewIn016,
  SHELF_ITEM_POSITIONS_016,
  startSugarActionIn013,
  stepBackAndGiveSpaceIn011,
  testCupCordTensionIn015,
} from './morningsPortal1Late';
import {
  advanceContemplativeScene,
  beginContemplativeScene,
  navigateToPerspective,
} from './scenes';
import {
  createRenderSequenceGuard,
  resolveShareCardFocalPoint,
} from './shareCard';
import {
  createInitialWorldState,
  loadWorldFromSlot,
  saveWorldToSlot,
} from './storage';
import {
  beginNextVisitFromInterval,
  completeFarewellToInterval,
  departCurrentVisit,
  enterHomeReflection,
} from './visitLifecycle';
import { EpisodeId, WorldState } from './types';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

function advanceThroughVisitCycle(world: WorldState, expectedNext: EpisodeId): WorldState {
  const departed = departCurrentVisit(world);
  assert.equal(departed.visit.phase, 'departed');
  assert.equal(departed.visit.pendingNextEpisodeId, expectedNext);
  const street = completeFarewellToInterval(departed);
  assert.equal(street.visit.phase, 'departed');
  assert.equal(street.visit.farewellCompleted, true);
  assert.equal(street.visit.intervalStage, 'street');
  const home = enterHomeReflection(street);
  assert.equal(home.visit.intervalStage, 'home');
  const nextMorning = beginNextVisitFromInterval(home);
  assert.equal(nextMorning.dramaturgia.activeEpisodeId, expectedNext);
  return nextMorning;
}

test('Item 10.1–10.3 (Cup 011): moving bowl/cloth invalidates placement, blocks conclude while sniffing, and emits animal_drink', () => {
  let w = enterEpisode(createInitialWorldState(), '011');
  assert.equal(w.encounter011.bowlSurface ?? 'table', 'table');
  assert.equal(w.encounter011.clothSurface ?? 'table', 'table');

  // Place bowl validly near ajar doorway (transitions surface to floor)
  w = placeWaterBowlIn011(w, { x: 66, y: 78 }).world;
  assert.equal(w.encounter011.bowlSurface, 'floor');
  assert.equal(w.encounter011.bowlPlacedNearDoor, true);

  // Place cloth validly beside bowl
  w = placeCleanClothIn011(w, { x: 54, y: 80 }).world;
  assert.equal(w.encounter011.clothSurface, 'floor');
  assert.equal(w.encounter011.clothPlacedBesideBowl, true);

  // Moving cloth far away invalidates clothPlacedBesideBowl
  const movedClothFar = placeCleanClothIn011(w, { x: 18, y: 24 });
  assert.equal(movedClothFar.world.encounter011.clothPlacedBesideBowl, false);
  assert.equal(movedClothFar.world.encounter011.bowlPlacedNearDoor, true);

  // Moving bowl far from doorway invalidates bowlPlacedNearDoor (and live check in stepBack refuses!)
  const movedBowlFar = placeWaterBowlIn011(w, { x: 15, y: 22 });
  assert.equal(movedBowlFar.world.encounter011.bowlPlacedNearDoor, false);
  const blockedSpace = stepBackAndGiveSpaceIn011(movedBowlFar.world);
  assert.equal(blockedSpace.world.encounter011.gaveSpace, false);

  // Place both validly, step back -> animal sniffs, NOT drinking yet
  w = placeWaterBowlIn011(w, { x: 66, y: 78 }).world;
  w = placeCleanClothIn011(w, { x: 54, y: 80 }).world;
  w = stepBackAndGiveSpaceIn011(w).world;
  assert.equal(w.encounter011.animalState, 'sniffing');

  // Concluding while sniffing MUST NOT be offered and MUST be refused
  const sniffingStep = getPortal1LateMorningStep(w, '011');
  assert.equal(
    sniffingStep.choices.some((c) => c.id === 'c011_concluir'),
    false
  );
  const earlyConclude = advancePortal1LateMorning(w, '011', 'c011_concluir');
  assert.equal(earlyConclude.changed, false);
  assert.equal(earlyConclude.world.dramaturgia.completedEpisodes.includes('011'), false);

  // Drinking lowers waterLevel and emits dedicated 'animal_drink' cue
  const beforeWater = w.encounter011.waterLevel ?? 1;
  const drinkRes = advanceAnimalDrinkingIn011(w);
  assert.equal(drinkRes.changed, true);
  assert.equal(drinkRes.audioCue, 'animal_drink');
  assert.equal(drinkRes.world.encounter011.animalState, 'drinking');
  assert.ok((drinkRes.world.encounter011.waterLevel ?? 1) < beforeWater);

  // Now conclusion succeeds cleanly
  const done = advancePortal1LateMorning(drinkRes.world, '011', 'c011_concluir');
  assert.equal(done.world.dramaturgia.completedEpisodes.includes('011'), true);
});

test('Item 10.4 (Cups 012 & 013): 012 stops repeating oscillation once stable; 013 bell before sugar does not advance; used_later sweetens cup', () => {
  // 012: stabilize at boundary, then further moves do not increment cupOscillationNonce
  let w12 = enterEpisode(createInitialWorldState(), '012');
  w12 = moveCupToSaltBoundaryIn012(w12, 46).world;
  assert.equal(w12.encounter012.cupStoppedAtBoundary, true);
  assert.equal(w12.encounter012.flameStabilized, true);
  const nonceAfterStop = w12.encounter012.cupOscillationNonce ?? 0;
  const w12Again = moveCupToSaltBoundaryIn012(w12, 47).world;
  assert.equal(w12Again.encounter012.cupOscillationNonce ?? 0, nonceAfterStop);

  // 013: ringing bell BEFORE sugar action rings audibly without advancing beat
  let w13 = enterEpisode(createInitialWorldState(), '013');
  const earlyBell = ringBrassBellIn013(w13);
  assert.equal(earlyBell.audioCue, 'silver');
  assert.equal(earlyBell.world.encounter013.bellRung, false);
  assert.equal(earlyBell.world.encounter013.stepId, 'm013_chegada_acucareiro');
  // Choosing sugar outcome before bell interrupted is refused
  const prematureDecision = chooseSugarAfterNoIn013(earlyBell.world, 'used_later');
  assert.equal(prematureDecision.changed, false);

  // Start tactile spoon action with coordinates -> bell freezes spoon at interrupted position -> used_later sweetens drink
  w13 = startSugarActionIn013(w13, { x: 58, y: 54 }).world;
  assert.equal(w13.encounter013.sugarActionStarted, true);
  assert.deepEqual(w13.encounter013.spoonPos, { x: 58, y: 54 });
  w13 = ringBrassBellIn013(w13).world;
  assert.equal(w13.encounter013.bellRung, true);
  assert.deepEqual(w13.encounter013.sugarInterruptedAtPos, { x: 58, y: 54 });

  const scoopsBefore = w13.tableObjects.xicara.sugarScoops ?? 0;
  const sweetened = chooseSugarAfterNoIn013(w13, 'used_later').world;
  assert.equal(sweetened.encounter013.coffeeSweetenedLater, true);
  assert.equal(sweetened.encounter013.sugarDecision, 'used_later');
  assert.ok((sweetened.tableObjects.xicara.sugarScoops ?? 0) > scoopsBefore);
});

test('Item 10.5 (Cup 015): knife click without drag refuses cut, cut never fabricates tension, and Bode cleans knife before putting away', () => {
  let w = enterEpisode(createInitialWorldState(), '015');

  // Plain click (undefined knifeDropPos, no accessibleShortcut) MUST NOT cut the cord
  const clickCut = cutCordWithCleanKnifeIn015(w, 'player');
  assert.equal(clickCut.changed, false);
  assert.equal(clickCut.world.encounter015.cordCut, false);

  // Dragging knife onto cord cuts without fabricating pullTestedAgainstCord
  const draggedCut = cutCordWithCleanKnifeIn015(w, 'player', { x: 64, y: 50 });
  assert.equal(draggedCut.changed, true);
  assert.equal(draggedCut.world.encounter015.cordCut, true);
  assert.equal(draggedCut.world.encounter015.pullTestedAgainstCord, false);

  // Moving cup freely triggers Bode 'cleaning' stage first, then finishBodeKnifeCleanupIn015 puts it away
  const movedFree = moveCupFreelyAfterCutIn015(draggedCut.world, { x: 26, y: 60 }).world;
  assert.equal(movedFree.encounter015.bodeKnifeStage, 'cleaning');
  assert.equal(movedFree.encounter015.bodePutKnifeAway, false);

  const cleaned = finishBodeKnifeCleanupIn015(movedFree).world;
  assert.equal(cleaned.encounter015.bodeKnifeStage, 'put_away');
  assert.equal(cleaned.encounter015.bodePutKnifeAway, true);
});

test('Item 10.6 (Cup 016): enforces 3-stage descent, forbids beam teleport, and blocks shelf before descending', () => {
  let w = enterEpisode(createInitialWorldState(), '016');
  assert.ok(ASSETS.lamparina016Apagada.endsWith('lamparina_016_apagada.webp'));

  // Light lantern on table
  w = lightLanternIn016(w).world;
  assert.equal(w.encounter016.descentView, 'table');

  // Direct jump table -> cellar_steps MUST be rejected
  const skipJump = setCellarDescentViewIn016(w, 'cellar_steps');
  assert.equal(skipJump.changed, false);
  assert.equal(skipJump.world.encounter016.descentView, 'table');

  // Moving lantern beam on table MUST NEVER teleport descentView
  const beamOnTable = moveLanternBeamIn016(w, 30, 74);
  assert.equal(beamOnTable.world.encounter016.descentView, 'table');
  assert.equal(beamOnTable.world.encounter016.stepsIlluminated, false);

  // Step 2: door_threshold uses porta_porao.webp right-side ajar step region and blocks premature descent & shelf inspection
  w = setCellarDescentViewIn016(w, 'door_threshold').world;
  assert.equal(w.encounter016.descentView, 'door_threshold');
  assert.equal(w.encounter016.stepsIlluminated, false);

  // Attempting to descend before illuminating the threshold step MUST be rejected cleanly
  const unlitStepDescent = setCellarDescentViewIn016(w, 'cellar_steps');
  assert.equal(unlitStepDescent.changed, false);
  assert.equal(unlitStepDescent.reason, 'must_illuminate_step_first');
  assert.equal(unlitStepDescent.world.encounter016.descentView, 'door_threshold');

  // Old cellar-left coordinates (34, 72) MUST NOT illuminate the right-side ajar steps in door_threshold
  const leftMissAtThreshold = moveLanternBeamIn016(w, 34, 72).world;
  assert.equal(leftMissAtThreshold.encounter016.stepsIlluminated, false);

  // Upper shelf coordinates at door_threshold still cannot illuminate or inspect the deep cellar shelf
  const medoPos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  const beamAtThreshold = moveLanternBeamIn016(w, medoPos.x, medoPos.y).world;
  assert.equal(beamAtThreshold.encounter016.shelfIlluminated, false);
  const earlyShelfInspect = inspectCellarShelfItemIn016(beamAtThreshold, 'frasco_medo');
  assert.equal(earlyShelfInspect.changed, false);
  assert.equal(earlyShelfInspect.world.encounter016.inspectedShelfItems.length, 0);

  // Illuminating the right-side ajar steps in door_threshold unlocks descending to cellar_steps
  w = moveLanternBeamIn016(w, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  assert.equal(w.encounter016.stepsIlluminated, true);
  assert.equal(w.encounter016.stepsDescended, 0);

  // Step 3: cellar_steps allows illuminating and inspecting shelf items WITHOUT mutating stepsDescended
  w = setCellarDescentViewIn016(w, 'cellar_steps').world;
  assert.equal(w.encounter016.descentView, 'cellar_steps');
  assert.equal(w.encounter016.stepsDescended, 1);
  w = moveLanternBeamIn016(w, medoPos.x, medoPos.y).world;
  assert.equal(w.encounter016.shelfIlluminated, true);
  assert.equal(w.encounter016.stepsDescended, 1);
  w = inspectCellarShelfItemIn016(w, 'frasco_medo').world;
  assert.ok(w.encounter016.inspectedShelfItems.includes('frasco_medo'));
});

test('Item 10.7 (Cup 017): staggered Bode gestures execute beat-by-beat even if table is left untouched and Small Chair stays immobile', () => {
  let w = enterEpisode(createInitialWorldState(), '017');
  assert.ok(ASSETS.xicara014Intacta.endsWith('xicara_014_intacta.webp'));
  assert.equal(w.encounter017.markedCupRotated, false);
  assert.equal(w.encounter017.bodeKnifePushedAside ?? false, false);
  assert.equal(w.encounter017.bodeShiftedAdultChair, false);
  assert.equal(w.encounter017.bodeCupNudgedOutOfLine ?? false, false);

  // Leave the table completely untouched (reorganizedCount === 0) and walk the 4 beats
  w = advancePortal1LateMorning(w, '017', 'c017_aproximar_mesa').world;
  assert.equal(w.encounter017.markedCupRotated, true);
  assert.equal(w.encounter017.bodeLastAction, 'rotate_cup');
  assert.equal(w.encounter017.bodeKnifePushedAside ?? false, false);

  w = advancePortal1LateMorning(w, '017', 'c017_seguir_xicara_marcada').world;
  assert.equal(w.encounter017.bodeKnifePushedAside, true);
  assert.equal(w.encounter017.bodeLastAction, 'push_knife');
  assert.equal(w.encounter017.bodeShiftedAdultChair, false);

  w = advancePortal1LateMorning(w, '017', 'c017_ouvir_voz_porta').world;
  assert.equal(w.encounter017.bodeShiftedAdultChair, true);
  assert.equal(w.encounter017.bodeLastAction, 'shift_chair');
  assert.equal(w.encounter017.bodeCupNudgedOutOfLine ?? false, false);

  w = advancePortal1LateMorning(w, '017', 'c017_concluir').world;
  assert.equal(w.encounter017.bodeCupNudgedOutOfLine, true);
  assert.equal(w.encounter017.bodeLastAction, 'nudge_cup');
  assert.equal(w.encounter017.reorganizedCount, 0);
  assert.equal(w.dramaturgia.completedEpisodes.includes('017'), true);
  assert.equal(w.dramaturgia.smallChairOrientation, 'wall');
});

test('Item 10.8–10.10 (Domain Guards): blocks premature 011–017 conclusion, blocks early/invalid Ruptura I actions, and locks concluded Ruptura I', () => {
  const fresh = createInitialWorldState();

  // Premature conclusion of 011–017 via concludeEpisode or applyEpisodeAction MUST fail
  for (const epId of ['011', '012', '013', '014', '015', '016', '017'] as const) {
    const entered = enterEpisode(fresh, epId);
    const viaConclude = concludeEpisode(entered, epId, { outcomeMode: 'realized' });
    assert.equal(
      viaConclude.dramaturgia.completedEpisodes.includes(epId),
      false,
      `Episode ${epId} must not conclude prematurely via concludeEpisode`
    );
    const viaPrimary = applyEpisodeAction(entered, epId, 'primary');
    assert.equal(
      viaPrimary.dramaturgia.completedEpisodes.includes(epId),
      false,
      `Episode ${epId} must not conclude prematurely via applyEpisodeAction(primary)`
    );
    const viaObserve = applyEpisodeAction(entered, epId, 'observe');
    assert.equal(
      viaObserve.dramaturgia.completedEpisodes.includes(epId),
      false,
      `Episode ${epId} must not conclude prematurely via applyEpisodeAction(observe)`
    );
  }

  // Ruptura I actions on Cup 001 (before 017 completed) MUST be rejected
  assert.equal(canEnterRuptura1Chamber(fresh), false);
  const earlyUncover = applyEpisodeAction(fresh, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(earlyUncover.dramaturgia.ruptura1Stage, 'covered');
  const earlyManifest = applyEpisodeAction(fresh, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  assert.equal(earlyManifest.dramaturgia.ruptura1ChosenObject, null);

  // Eligible Ruptura I chamber state
  const eligible: WorldState = {
    ...fresh,
    dramaturgia: {
      ...fresh.dramaturgia,
      activeEpisodeId: 'ruptura_1',
      completedEpisodes: ['017'],
    },
  };

  // Manifesting before uncovering MUST fail
  const manifestWhileCovered = applyEpisodeAction(eligible, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  assert.equal(manifestWhileCovered.dramaturgia.ruptura1Stage, 'covered');
  assert.equal(manifestWhileCovered.dramaturgia.ruptura1ChosenObject, null);

  // Uncover -> invalid object ID MUST be rejected (no silent fallback to RUPTURA1_OBJECTS[0])
  const uncovered = applyEpisodeAction(eligible, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(uncovered.dramaturgia.ruptura1Stage, 'uncovered');
  const invalidObj = applyEpisodeAction(uncovered, 'ruptura_1', 'ruptura1_object', 'objeto_inventado_invalido');
  assert.equal(invalidObj.dramaturgia.ruptura1Stage, 'uncovered');
  assert.equal(invalidObj.dramaturgia.ruptura1ChosenObject, null);

  // Sealing before manifesting or concluding before sealing MUST fail
  assert.equal(applyEpisodeAction(uncovered, 'ruptura_1', 'ruptura1_seal').dramaturgia.ruptura1Stage, 'uncovered');
  assert.equal(applyEpisodeAction(uncovered, 'ruptura_1', 'ruptura1_conclude').dramaturgia.ruptura1Stage, 'uncovered');

  // Valid flow: manifest -> seal -> conclude -> immutable!
  const manifested = applyEpisodeAction(uncovered, 'ruptura_1', 'ruptura1_object', 'lamparina');
  assert.equal(manifested.dramaturgia.ruptura1Stage, 'manifested');
  const sealed = applyEpisodeAction(manifested, 'ruptura_1', 'ruptura1_seal');
  assert.equal(sealed.dramaturgia.ruptura1Stage, 'sealed');
  const concluded = applyEpisodeAction(sealed, 'ruptura_1', 'ruptura1_conclude');
  assert.equal(concluded.dramaturgia.ruptura1Stage, 'concluded');
  assert.equal(concluded.dramaturgia.completedEpisodes.includes('ruptura_1'), true);

  // Modifying or reverting concluded Ruptura I MUST be rejected
  const afterConcludeObj = applyEpisodeAction(concluded, 'ruptura_1', 'ruptura1_object', 'sal');
  assert.equal(afterConcludeObj.dramaturgia.ruptura1ChosenObject, 'lamparina');
  assert.equal(afterConcludeObj.dramaturgia.ruptura1Stage, 'concluded');
  const afterConcludeUncover = applyEpisodeAction(concluded, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(afterConcludeUncover.dramaturgia.ruptura1Stage, 'concluded');
});

test('Item 10.11 (ShareCard): per-episode focal points and monotonic async sequence guard prevent stale toggle overwrites', () => {
  const f011 = resolveShareCardFocalPoint('011');
  assert.ok(f011.x > 0.65, 'Cup 011 focal point should favor the ajar doorway on the right');
  const fR1 = resolveShareCardFocalPoint('ruptura_1');
  assert.ok(fR1.x >= 0.45 && fR1.x <= 0.6, 'Ruptura I focal point should center on the mirror');

  // Simulate rapid toggle: seq1 starts (slow), seq2 starts & finishes before seq1 resolves
  const guard = createRenderSequenceGuard();
  const seq1 = guard.next();
  assert.equal(guard.isCurrent(seq1), true);
  const seq2 = guard.next();
  assert.equal(guard.isCurrent(seq1), false, 'Stale async render must be rejected');
  assert.equal(guard.isCurrent(seq2), true, 'Latest async render must remain active');
  guard.invalidate();
  assert.equal(guard.isCurrent(seq2), false);
});

test('Continuous Portal I Campaign (001 -> 017 -> Ruptura I -> Desvelamento I) via real visits, home recolhimento, and save/load round-trip (NO prepareMorningVisitState)', () => {
  const storage = createMemoryStorage();
  let w = createInitialWorldState();

  // --- 001: O Primeiro Café ---
  w = enterCafeIntoEncounter001(w).world;
  for (let i = 0; i < 30 && !w.dramaturgia.completedEpisodes.includes('001'); i++) {
    const step = getEncounter001Step(w);
    if (step.stepId === 'mov7_olhar_porta' && !w.encounter001.doorDiscovered) {
      w = inspectCellarDoorInEncounter001(w).world;
      continue;
    }
    if (step.choices.length === 0) break;
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('001'));

  // Transition 001 -> 002 through real farewell -> street -> home -> next morning
  w = advanceThroughVisitCycle(w, '002');

  // --- 002: O Lugar que Espera ---
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  for (let i = 0; i < 20 && !w.dramaturgia.completedEpisodes.includes('002'); i++) {
    const step = getEncounter002Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter002(w, step.choices[0].id).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('002'));
  w = advanceThroughVisitCycle(w, '003');

  // --- 003: A Palavra que Falta ---
  assert.equal(w.dramaturgia.activeEpisodeId, '003');
  for (let i = 0; i < 25 && !w.dramaturgia.completedEpisodes.includes('003'); i++) {
    if (w.encounter003.stepId === 'm003_quadro_palavras' && w.encounter003.chalkBoardStage === 'written') {
      w = advanceChalkboardEraseIn003(w).world;
      continue;
    }
    const step = getEncounter003Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter003(w, step.choices[0].id).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('003'));
  w = advanceThroughVisitCycle(w, '004');

  // --- 004 through 010 via authentic lived morning progressions ---
  for (const choice of [
    'notar_duas_xicaras_004',
    'olhar_segunda_xicara_004',
    'inclinar_mais_004',
    'olhar_traco_proprio_004',
    'comparar_duas_xicaras_004',
    'encerrar_conversa_004',
  ]) {
    w = advancePortal1Morning(w, '004', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('004'));
  w = advanceThroughVisitCycle(w, '005');

  for (const choice of [
    'tentar_limpar_acucar_005',
    'olhar_quadro_sim_005',
    'apagar_linha_menor_005',
    'apagar_sim_005',
    'escolher_puro_005',
  ]) {
    w = advancePortal1Morning(w, '005', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('005'));
  w = advanceThroughVisitCycle(w, '006');

  for (const choice of [
    'observar_xicara_espelho_006',
    'acompanhar_giro_porcelana_006',
    'acompanhar_espelho_006',
    'aproximar_maos_006',
    'segurar_duas_maos_006',
    'sentir_calor_real_006',
    'encerrar_conversa_006',
  ]) {
    w = advancePortal1Morning(w, '006', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('006'));
  w = advanceThroughVisitCycle(w, '007');

  for (const choice of [
    'destampar_xicara_007',
    'receber_chave_007',
    'caminhar_limiar_007',
    'reconhecer_limiar_007',
    'recuar_limiar_007',
  ]) {
    w = advancePortal1Morning(w, '007', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('007'));

  // Save & reload round-trip at mid-campaign checkpoint (007)
  const saved = saveWorldToSlot('slot_1', w, { label: 'Campanha Portal I', storage });
  assert.equal(saved.ok, true);
  const reloaded = loadWorldFromSlot('slot_1', storage);
  assert.equal(reloaded.ok, true, 'Saved slot_1 must reload cleanly');
  assert.ok(reloaded.state);
  w = reloaded.state!;
  assert.ok(w.dramaturgia.completedEpisodes.includes('007'));
  w = advanceThroughVisitCycle(w, '008');

  for (const choice of [
    'primeiro_gole_008',
    'responder_entender_008',
    'segundo_gole_008',
    'olhar_acucareiro_008',
    'manter_puro_008',
  ]) {
    w = advancePortal1Morning(w, '008', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('008'));
  w = advanceThroughVisitCycle(w, '009');

  for (const choice of [
    'perguntar_cadeira_009',
    'escutar_silencio_009',
    'respeitar_vazio_009',
    'encerrar_conversa_009',
  ]) {
    w = advancePortal1Morning(w, '009', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('009'));
  w = advanceThroughVisitCycle(w, '010');

  for (const choice of [
    'escutar_arranhao_010',
    'escutar_nao_010',
    'escutar_chega_010',
    'escutar_eu_avisei_010',
    'escutar_ultima_batida_010',
    'olhar_guardanapo_010',
    'marcar_traco_guardanapo_010',
  ]) {
    w = advancePortal1Morning(w, '010', choice).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('010'));
  w = advanceThroughVisitCycle(w, '011');

  // --- 011: O Animal Ferido ---
  assert.equal(w.dramaturgia.activeEpisodeId, '011');
  w = advancePortal1LateMorning(w, '011', 'c011_olhar_tigela').world;
  w = placeWaterBowlIn011(w, { x: 66, y: 78 }).world;
  w = placeCleanClothIn011(w, { x: 54, y: 80 }).world;
  w = advancePortal1LateMorning(w, '011', 'c011_ir_espaco').world;
  w = stepBackAndGiveSpaceIn011(w).world;
  w = advanceAnimalDrinkingIn011(w).world;
  w = advancePortal1LateMorning(w, '011', 'c011_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('011'));
  w = advanceThroughVisitCycle(w, '012');

  // --- 012: A Raiva que Guardava o Limite ---
  w = advancePortal1LateMorning(w, '012', 'c012_examinar_sal').world;
  w = moveCupToSaltBoundaryIn012(w, 46).world;
  w = advancePortal1LateMorning(w, '012', 'c012_ouvir_bode').world;
  w = advancePortal1LateMorning(w, '012', 'c012_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('012'));
  w = advanceThroughVisitCycle(w, '013');

  // --- 013: O Primeiro Não ---
  w = startSugarActionIn013(w, { x: 56, y: 55 }).world;
  w = ringBrassBellIn013(w).world;
  w = advancePortal1LateMorning(w, '013', 'c013_escutar_porta').world;
  w = advancePortal1LateMorning(w, '013', 'c013_pousar_acucareiro').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('013'));
  w = advanceThroughVisitCycle(w, '014');

  // --- 014: A Marca na Xícara ---
  w = beginContemplativeScene(w, '014').world;
  for (let i = 0; i < 30 && w.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w = advanceContemplativeScene(w).world;
  }
  assert.ok(w.dramaturgia.completedEpisodes.includes('014'));
  w = advanceThroughVisitCycle(w, '015');

  // --- 015: A Faca Limpa ---
  w = testCupCordTensionIn015(w, { x: 20, y: 60 }).world;
  w = cutCordWithCleanKnifeIn015(w, 'player', { x: 64, y: 50 }).world;
  w = moveCupFreelyAfterCutIn015(w, { x: 25, y: 60 }).world;
  w = finishBodeKnifeCleanupIn015(w).world;
  w = advancePortal1LateMorning(w, '015', 'c015_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('015'));

  // Second save & reload round-trip before the cellar descent
  const saved2 = saveWorldToSlot('slot_1', w, { label: 'Antes da 016', storage });
  assert.equal(saved2.ok, true);
  const reloaded2 = loadWorldFromSlot('slot_1', storage);
  assert.equal(reloaded2.ok, true);
  w = reloaded2.state!;
  assert.ok(w.dramaturgia.completedEpisodes.includes('015'));
  w = advanceThroughVisitCycle(w, '016');

  // --- 016: A Luz que Desce (3-stage descent) ---
  w = lightLanternIn016(w).world;
  w = setCellarDescentViewIn016(w, 'door_threshold').world;
  w = moveLanternBeamIn016(w, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  w = setCellarDescentViewIn016(w, 'cellar_steps').world;
  const medoPos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  w = moveLanternBeamIn016(w, medoPos.x, medoPos.y).world;
  w = inspectCellarShelfItemIn016(w, 'frasco_medo').world;
  w = advancePortal1LateMorning(w, '016', 'c016_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('016'));
  assert.equal(canEnterRuptura1Chamber(w), false);
  w = advanceThroughVisitCycle(w, '017');

  // --- 017: Antes da Ordem (leave-as-is path + staggered Bode gestures) ---
  w = advancePortal1LateMorning(w, '017', 'c017_aproximar_mesa').world;
  w = advancePortal1LateMorning(w, '017', 'c017_seguir_xicara_marcada').world;
  w = advancePortal1LateMorning(w, '017', 'c017_ouvir_voz_porta').world;
  w = advancePortal1LateMorning(w, '017', 'c017_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('017'));
  assert.equal(canEnterRuptura1Chamber(w), true);
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  // Transition 017 -> Ruptura I through the real visit cycle
  w = advanceThroughVisitCycle(w, 'ruptura_1');
  w = navigateToPerspective(w, 'limiar');
  assert.equal(w.perspective, 'limiar');
  assert.equal(w.dramaturgia.ruptura1Stage, 'covered');

  // --- Ruptura I: O Espelho do Porão ---
  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_uncover');
  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_seal');
  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_conclude');
  assert.equal(w.dramaturgia.ruptura1Stage, 'concluded');
  assert.ok(w.dramaturgia.completedEpisodes.includes('ruptura_1'));

  // Desvelamento I unlocks with the official verbatim authorial manuscript; Portal II remains untouched
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), true);
  const exilio = getAnatomiaUnveiling('nigredo_1_exilio');
  assert.equal(exilio?.subtitle, 'Aquilo que a sombra aprisiona');
  assert.ok(exilio?.manuscriptParagraphs && exilio.manuscriptParagraphs.length > 100);
  assert.ok(exilio?.manuscriptBlocks?.some((b) => b.kind === 'separator'));
  assert.ok(exilio?.manuscriptBlocks?.some((b) => b.kind === 'italic'));
  assert.equal(getAnatomiaUnveiling('nigredo_2_matriz')?.manuscriptParagraphs, null);
  assert.equal(getEpisodeImplementationStatus('018'), 'reference_only');
});

test('Finalização Portal I: hardened manifestation completion rules for Cups 011, 013, 015, and 016', () => {
  // 011: Moving bowl away while sniffing interrupts cleanly WITHOUT lowering waterLevel
  let w11 = enterEpisode(createInitialWorldState(), '011');
  w11 = advancePortal1LateMorning(w11, '011', 'c011_olhar_tigela').world;
  w11 = placeWaterBowlIn011(w11, { x: 66, y: 78 }).world;
  w11 = placeCleanClothIn011(w11, { x: 54, y: 80 }).world;
  w11 = advancePortal1LateMorning(w11, '011', 'c011_ir_espaco').world;
  w11 = stepBackAndGiveSpaceIn011(w11).world;
  assert.equal(w11.encounter011.animalState, 'sniffing');
  assert.equal(w11.encounter011.waterLevel, 1);

  // Move bowl away to invalid spot before drinking completes
  w11 = {
    ...w11,
    encounter011: {
      ...w11.encounter011,
      bowlFloorPos: { x: 88, y: 30 },
      bowlPos: { x: 88, y: 30 },
    },
  };
  const interrupted11 = advanceAnimalDrinkingIn011(w11);
  assert.equal(interrupted11.rejected, true);
  assert.equal(interrupted11.reason, 'bowl_or_cloth_moved_before_drinking');
  assert.equal(interrupted11.world.encounter011.waterLevel, 1);
  assert.equal(interrupted11.world.encounter011.animalState, 'retreated');

  // 013: Repeat sugar decision after recording cannot duplicate sugarScoops
  let w13 = enterEpisode(createInitialWorldState(), '013');
  w13 = startSugarActionIn013(w13).world;
  w13 = ringBrassBellIn013(w13).world;
  const first13 = chooseSugarAfterNoIn013(w13, 'used_later');
  assert.equal(first13.changed, true);
  const scoopsAfterFirst = first13.world.tableObjects.xicara.sugarScoops ?? 0;
  const repeat13 = chooseSugarAfterNoIn013(first13.world, 'used_later');
  assert.equal(repeat13.rejected, true);
  assert.equal(repeat13.reason, 'sugar_decision_already_recorded');
  assert.equal(repeat13.world.tableObjects.xicara.sugarScoops ?? 0, scoopsAfterFirst);

  // 015: Cannot conclude before bodePutKnifeAway === true; succeeds once knife is put away
  let w15 = enterEpisode(createInitialWorldState(), '015');
  w15 = testCupCordTensionIn015(w15, { x: 20, y: 60 }).world;
  w15 = cutCordWithCleanKnifeIn015(w15, 'player', { x: 64, y: 50 }).world;
  w15 = moveCupFreelyAfterCutIn015(w15, { x: 25, y: 60 }).world;
  assert.equal(w15.encounter015.bodePutKnifeAway, false);
  const premature15 = advancePortal1LateMorning(w15, '015', 'c015_concluir');
  assert.equal(premature15.rejected, true);
  assert.equal(premature15.reason, 'bode_knife_not_put_away');
  assert.equal(premature15.world.dramaturgia.completedEpisodes.includes('015'), false);

  w15 = finishBodeKnifeCleanupIn015(w15).world;
  assert.equal(w15.encounter015.bodePutKnifeAway, true);
  w15 = advancePortal1LateMorning(w15, '015', 'c015_concluir').world;
  assert.equal(w15.dramaturgia.completedEpisodes.includes('015'), true);

  // 016: Cannot conclude with 0 inspected shelf items; succeeds with 1 inspected item (not all 4)
  let w16 = enterEpisode(createInitialWorldState(), '016');
  w16 = lightLanternIn016(w16).world;
  w16 = setCellarDescentViewIn016(w16, 'door_threshold').world;
  w16 = moveLanternBeamIn016(w16, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  w16 = setCellarDescentViewIn016(w16, 'cellar_steps').world;
  w16 = moveLanternBeamIn016(w16, SHELF_ITEM_POSITIONS_016.frasco_medo.x, SHELF_ITEM_POSITIONS_016.frasco_medo.y).world;
  assert.equal(w16.encounter016.shelfIlluminated, true);
  assert.equal(w16.encounter016.inspectedShelfItems.length, 0);

  const premature16 = advancePortal1LateMorning(w16, '016', 'c016_concluir');
  assert.equal(premature16.rejected, true);
  assert.equal(premature16.reason, 'shelf_item_not_inspected');
  assert.equal(premature16.world.dramaturgia.completedEpisodes.includes('016'), false);

  w16 = inspectCellarShelfItemIn016(w16, 'frasco_medo').world;
  assert.equal(w16.encounter016.inspectedShelfItems.length, 1);
  w16 = advancePortal1LateMorning(w16, '016', 'c016_concluir').world;
  assert.equal(w16.dramaturgia.completedEpisodes.includes('016'), true);

  // 016 Contemplative mode also satisfies the new inspectedShelfItems >= 1 requirement
  let w16c = enterEpisode(createInitialWorldState(), '016');
  w16c = beginContemplativeScene(w16c, '016').world;
  for (let i = 0; i < 30 && w16c.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w16c = advanceContemplativeScene(w16c).world;
  }
  assert.equal(w16c.dramaturgia.completedEpisodes.includes('016'), true);
  assert.ok(w16c.encounter016.inspectedShelfItems.length >= 1);
});

