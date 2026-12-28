import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
  ANIMAL_011_ANCHORS,
  ANIMAL_011_CANVAS,
  chooseSugarAfterNoIn013,
  computeAnimal011StagePlacement,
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
    'acompanhar_bule_ferro_009',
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
  w = cutCordWithCleanKnifeIn015(w, 'player', { x: 57, y: 47 }).world;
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
  w15 = cutCordWithCleanKnifeIn015(w15, 'player', { x: 57, y: 47 }).world;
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

function readWebpDimensions(relPublicPath: string): { width: number; height: number; hasAlpha: boolean } {
  const fullPath = path.join(process.cwd(), 'public', relPublicPath.replace(/^\//, ''));
  const buf = fs.readFileSync(fullPath);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    const flags = buf.readUInt8(20);
    const width = 1 + (buf.readUInt8(24) | (buf.readUInt8(25) << 8) | (buf.readUInt8(26) << 16));
    const height = 1 + (buf.readUInt8(27) | (buf.readUInt8(28) << 8) | (buf.readUInt8(29) << 16));
    return { width, height, hasAlpha: Boolean(flags & 0x10) };
  }
  if (chunk === 'VP8L') {
    const b0 = buf.readUInt8(21);
    const b1 = buf.readUInt8(22);
    const b2 = buf.readUInt8(23);
    const b3 = buf.readUInt8(24);
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    const hasAlpha = Boolean(b3 & 0x10);
    return { width, height, hasAlpha };
  }
  if (chunk === 'VP8 ') {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height, hasAlpha: false };
  }
  throw new Error(`Unsupported WebP chunk: ${chunk}`);
}

test('v46 BLOCO I (Items 1–3): normalized 640×480 undefined animal sprites and bowl-anchored Cup 011 consumption', () => {
  const animalSprites = [
    ASSETS.animal011Sombra,
    ASSETS.animal011Defesa,
    ASSETS.animal011Observando,
    ASSETS.animal011Aproximando,
    ASSETS.animal011Bebendo,
  ];
  for (const sprite of animalSprites) {
    const dim = readWebpDimensions(sprite);
    assert.equal(dim.width, ANIMAL_011_CANVAS.width, `${sprite} width`);
    assert.equal(dim.height, ANIMAL_011_CANVAS.height, `${sprite} height`);
    assert.equal(dim.hasAlpha, true, `${sprite} must preserve transparent RGBA channel`);
  }

  // Locked pawSupport baseline across all 5 normalized postures
  for (const [key, anchor] of Object.entries(ANIMAL_011_ANCHORS)) {
    assert.ok(
      Math.abs(anchor.pawSupport.y - 0.855) <= 0.01,
      `${key} pawSupport.y must stay locked on common floorboard line`
    );
  }

  // Consumption placement dynamically derives position from activeBowlPos so muzzle meets water meniscus
  const bowlA = { x: 56, y: 80 };
  const bowlB = { x: 74, y: 72 };
  const drinkA = computeAnimal011StagePlacement('consumption', bowlA);
  const drinkB = computeAnimal011StagePlacement('consumption', bowlB);

  assert.equal(drinkA.isBowlAnchored, true);
  assert.equal(drinkB.isBowlAnchored, true);
  assert.notEqual(drinkA.leftPct, drinkB.leftPct, 'Animal drinking X must track moved bowl');
  assert.notEqual(drinkA.topPct, drinkB.topPct, 'Animal drinking Y must track moved bowl');
  assert.ok(
    Math.hypot(
      drinkA.muzzleStagePos.x - drinkA.bowlWaterSurfacePos.x,
      drinkA.muzzleStagePos.y - drinkA.bowlWaterSurfacePos.y
    ) < 0.25,
    'Drinking muzzle must land on bowl A water meniscus'
  );
  assert.ok(
    Math.hypot(
      drinkB.muzzleStagePos.x - drinkB.bowlWaterSurfacePos.x,
      drinkB.muzzleStagePos.y - drinkB.bowlWaterSurfacePos.y
    ) < 0.25,
    'Drinking muzzle must land on bowl B water meniscus'
  );

  // Approaching interpolates along the vector toward the real bowl; observing stays anchored in doorway jamb
  const approachA = computeAnimal011StagePlacement('approaching', bowlA);
  const approachB = computeAnimal011StagePlacement('approaching', bowlB);
  assert.equal(approachA.isBowlAnchored, true);
  assert.ok(approachA.leftPct < approachB.leftPct, 'Approaching must track leftward bowl placement');

  const observeA = computeAnimal011StagePlacement('observing', bowlA);
  const observeB = computeAnimal011StagePlacement('observing', bowlB);
  assert.equal(observeA.isBowlAnchored, false);
  assert.equal(observeA.leftPct, observeB.leftPct, 'Observing remains concealed in doorway shadow');
});

test('v46 BLOCO II (Items 4–7): normalized Cup 006 porcelain, surface crack, localized mirror jaw, and Cup 014 turnaround', async () => {
  const {
    CUP006_CANVAS,
    CUP006_CRACK_GEOMETRY,
    CUP014_CANVAS,
    resolveContrastCup006RenderState,
    resolveMarkedCup014RenderState,
    resolveMirror006JawReveal,
  } = await import('./progressiveHintsHelpers');

  // Cup 006 normalized 512×512 transparent porcelain sprites
  for (const sprite of [ASSETS.xicara006Exterior, ASSETS.xicara006Borda, ASSETS.xicara006Interior]) {
    const dim = readWebpDimensions(sprite);
    assert.equal(dim.width, CUP006_CANVAS.width, `${sprite} width`);
    assert.equal(dim.height, CUP006_CANVAS.height, `${sprite} height`);
    assert.equal(dim.hasAlpha, true, `${sprite} RGBA alpha`);
  }

  // Canonical Cup 006 views must have crisp 1.0 single-view dominance (zero ghosted double handles)
  const ext006 = resolveContrastCup006RenderState(0);
  assert.equal(ext006.wExterior, 1);
  assert.equal(ext006.wRim, 0);
  assert.equal(ext006.wInterior, 0);
  const rim006 = resolveContrastCup006RenderState(90);
  assert.equal(rim006.wRim, 1);
  assert.equal(rim006.wExterior, 0);
  assert.equal(rim006.wInterior, 0);
  const int006 = resolveContrastCup006RenderState(180);
  assert.equal(int006.wInterior, 1);
  assert.equal(int006.wRim, 0);
  assert.equal(int006.wExterior, 0);

  // Crack geometry: occluded rim-hint only on exterior, visible inner glaze crack on rim & interior
  assert.equal(CUP006_CRACK_GEOMETRY.exterior_white.occludedToRimHint, true);
  assert.equal(CUP006_CRACK_GEOMETRY.rim_contrast.occludedToRimHint, false);
  assert.equal(CUP006_CRACK_GEOMETRY.interior_dark.occludedToRimHint, false);
  assert.ok(CUP006_CRACK_GEOMETRY.exterior_white.maxOpacity < CUP006_CRACK_GEOMETRY.rim_contrast.maxOpacity);

  // Mirror 006 same-face pair & localized lower-jaw tension transition
  const sereneMirrorDim = readWebpDimensions(ASSETS.reflexo006Sereno);
  const tenseMirrorDim = readWebpDimensions(ASSETS.reflexo006MandibulaTensa);
  assert.equal(sereneMirrorDim.width, tenseMirrorDim.width);
  assert.equal(sereneMirrorDim.height, tenseMirrorDim.height);

  const mirrorUp = resolveMirror006JawReveal(12, 'serene_tense_jaw', false);
  const mirrorTilted = resolveMirror006JawReveal(108, 'serene_tense_jaw', false);
  const mirrorReleased = resolveMirror006JawReveal(108, 'softened_honest', true);
  assert.equal(mirrorUp.perspective, 'serene_forehead');
  assert.equal(mirrorTilted.perspective, 'tense_jaw');
  assert.equal(mirrorUp.jawTensionOpacity, 1, 'Jaw tension is already constantly present in the composite face before release');
  assert.equal(mirrorTilted.jawTensionOpacity, 1, 'Tilting pans the aperture rather than fading jaw tension');
  assert.ok(mirrorUp.verticalPanPx > mirrorTilted.verticalPanPx, 'Tilting mirror shifts face vertically inside oval aperture');
  assert.equal(mirrorReleased.jawTensionOpacity, 0, 'Softened honest release relaxes jaw completely');

  // Cup 014 normalized 640×560 transparent porcelain sprites & sharpened turnaround
  for (const sprite of [
    ASSETS.xicara014Marcada,
    ASSETS.xicara014Obliqua,
    ASSETS.xicara014Intacta,
    ASSETS.xicara014VersoParcial,
  ]) {
    const dim = readWebpDimensions(sprite);
    assert.equal(dim.width, CUP014_CANVAS.width, `${sprite} width`);
    assert.equal(dim.height, CUP014_CANVAS.height, `${sprite} height`);
    assert.equal(dim.hasAlpha, true, `${sprite} RGBA alpha`);
  }

  const c14Marked = resolveMarkedCup014RenderState(0);
  const c14Oblique = resolveMarkedCup014RenderState(90);
  const c14Intact = resolveMarkedCup014RenderState(180);
  const c14Back = resolveMarkedCup014RenderState(270);
  assert.equal(c14Marked.wMarked, 1);
  assert.equal(c14Oblique.wOblique, 1);
  assert.equal(c14Intact.wIntact, 1);
  assert.equal(c14Back.wBack, 1);
  assert.equal(c14Marked.chipOnFrontArc, true);
  assert.equal(c14Intact.chipOnFrontArc, false);
  assert.ok(
    c14Oblique.chipRimXPct > c14Marked.chipRimXPct,
    'Rim chip must travel rightward along the rim ellipse from 0° to 90°'
  );
  assert.ok(
    c14Back.chipRimXPct < c14Marked.chipRimXPct,
    'Rim chip must emerge on the left rim ellipse at 270°'
  );
});

test('v46 BLOCO III (Items 8–16): 8 new 600×800 memory plates, all 10 decomposed mirror specs, and 7-fragment sequential silence montage', async () => {
  const {
    evaluateSilenceMontageTimeline,
    resolveRuptura1MirrorMemorySpec,
    SILENCE_MONTAGE_FRAGMENTS,
  } = await import('./ruptura1Helpers');

  // Verify all 8 new decomposed base plates & bespoke paintings exist on disk at exact 600×800 canvas
  const newMemoryPlates = [
    ASSETS.memoria015FundoLimpo,
    ASSETS.memoria002FundoLimpo,
    ASSETS.memoria009FundoLimpo,
    ASSETS.memoria014FundoLimpo,
    ASSETS.memoria016PrateleiraLimpa,
    ASSETS.memoria005GuardanapoRasgado,
    ASSETS.memoria012SalFronteira,
    ASSETS.memoria004GotaCafe,
  ];
  for (const plate of newMemoryPlates) {
    const dim = readWebpDimensions(plate);
    assert.equal(dim.width, 600, `${plate} width must be 600`);
    assert.equal(dim.height, 800, `${plate} height must be 800`);
  }

  // All 10 mirror objects must declare decomposed layers + authorial constraints
  const all10Objects = [
    'faca_limpa',
    'frasco_medo',
    'pano_escuro',
    'cadeira_vazia',
    'xicara_rachada',
    'lamparina',
    'silencio',
    'guardanapo_rasgado',
    'sal',
    'gota_cafe',
  ];
  for (const objId of all10Objects) {
    const spec = resolveRuptura1MirrorMemorySpec(objId);
    assert.equal(spec.objectId, objId);
    assert.equal(spec.usesPaintedPlate, true, `${objId} must use painted plate`);
    assert.equal(spec.usesDecomposedLayers, true, `${objId} must use decomposed layers`);
    assert.equal(spec.preservesAuthorialConstraint, true, `${objId} must preserve authorial constraint`);
  }

  // Silence montage: 7 canonical fragments visited in order, strictly <= 2 simultaneous visible
  assert.deepEqual(
    SILENCE_MONTAGE_FRAGMENTS.map((f) => f.id),
    ['escada', 'contencao', 'nome', 'marca', 'ausencia', 'possibilidade', 'luz']
  );
  const visitedOrder: string[] = [];
  for (let step = 0; step <= 200; step++) {
    const p = step / 200;
    const frame = evaluateSilenceMontageTimeline(p);
    assert.ok(
      frame.simultaneousVisibleCount <= 2,
      `At p=${p}, simultaneousVisibleCount=${frame.simultaneousVisibleCount} exceeded 2 (must never be a 6-painting collage)`
    );
    if (visitedOrder[visitedOrder.length - 1] !== frame.activeFragmentId) {
      visitedOrder.push(frame.activeFragmentId);
    }
  }
  assert.deepEqual(visitedOrder, [
    'escada',
    'contencao',
    'nome',
    'marca',
    'ausencia',
    'possibilidade',
    'luz',
  ]);
  const settled = evaluateSilenceMontageTimeline(1);
  assert.equal(settled.activeFragmentId, 'luz');
  assert.equal(settled.isSettled, true);
  assert.equal(settled.fragments.luz.opacity, 1);
});

test('v46 BLOCO IV (Items 17–20): Cup 015 isotropic 1600×900 blade geometry, interrupted assistance cleanup, and continuous pause-safe timelines', async () => {
  const {
    approachAnimalAbruptlyIn011,
    clearTemporaryAssistedStates,
    closestPointOnCordCurve015,
    computeCordGeometry015,
    getKnifeBladeContactPoint015,
    getKnifeCenterForBladePoint015,
    isKnifeOnCordZone015,
    KNIFE_SPRITE_GEOMETRY_015,
  } = await import('./morningsPortal1Late');
  const {
    evaluateRuptura1ClothTimeline,
    evaluateRuptura1ManifestTimeline,
    evaluateRuptura1TraversalTimeline,
    RUPTURA1_ASSISTED_CLOTH_DURATION_MS,
    RUPTURA1_TRAVERSAL_TOTAL_MS,
  } = await import('./ruptura1Helpers');

  // Item 17 / v47 Item 19: Real 1600×900 pixel-space tolerance & object-contain sprite dimensions
  assert.equal(KNIFE_SPRITE_GEOMETRY_015.renderedImageWidthPx, 142);
  assert.equal(KNIFE_SPRITE_GEOMETRY_015.renderedImageHeightPx, 54.91);
  assert.equal(KNIFE_SPRITE_GEOMETRY_015.cordContactTolerancePx, 24);

  const cupPos = { x: 38, y: 58 };
  const cordGeo = computeCordGeometry015({ cupX: cupPos.x, cupY: cupPos.y, cordCut: false });
  const exactKnifeCenter = getKnifeCenterForBladePoint015(cordGeo.curveMidpoint);
  const bladeEdgeOnCord = getKnifeBladeContactPoint015(exactKnifeCenter);
  const hitOnCord = closestPointOnCordCurve015(bladeEdgeOnCord, cordGeo);
  assert.ok(hitOnCord.distancePx <= 2, `Blade edge should land directly on cord curve (got ${hitOnCord.distancePx}px)`);
  assert.equal(isKnifeOnCordZone015(exactKnifeCenter, cupPos), true);

  // Horizontal offset of ~4.2% (~67px in 1600px stage) used to pass old 5% check, MUST fail under 34px isotropic check
  const farSidewaysKnife = { x: exactKnifeCenter.x + 6.5, y: exactKnifeCenter.y + 4.5 };
  assert.equal(isKnifeOnCordZone015(farSidewaysKnife, cupPos), false);

  // Placing blade on cup handle knot (< 52px) must also be rejected
  const onCupHandleKnife = getKnifeCenterForBladePoint015(cupPos);
  assert.equal(isKnifeOnCordZone015(onCupHandleKnife, cupPos), false);

  // Item 18: clearTemporaryAssistedStates clears transient assisted cut state without reverting cordCut or coordinates
  let w15 = enterEpisode(createInitialWorldState(), '015');
  w15 = {
    ...w15,
    encounter015: {
      ...w15.encounter015,
      knifeAssistedCutting: true,
      knifeAngleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
      knifePos: { x: 61, y: 51 },
      cordCut: true,
    },
  };
  const cleaned15 = clearTemporaryAssistedStates(w15);
  assert.equal(cleaned15.encounter015.knifeAssistedCutting, false);
  assert.equal(cleaned15.encounter015.knifeAngleDeg, KNIFE_SPRITE_GEOMETRY_015.restAngleDeg);
  assert.deepEqual(cleaned15.encounter015.knifePos, { x: 61, y: 51 });
  assert.equal(cleaned15.encounter015.cordCut, true, 'Must never revert irreversible cordCut');

  // Item 19: Continuous pause-safe manifest & cloth timelines
  const m0 = evaluateRuptura1ManifestTimeline('faca_limpa', 0, false);
  const mMidA = evaluateRuptura1ManifestTimeline('faca_limpa', 720, false);
  const mMidB = evaluateRuptura1ManifestTimeline('faca_limpa', 720, false);
  const mEnd = evaluateRuptura1ManifestTimeline('faca_limpa', 5000, false);
  const mReduced = evaluateRuptura1ManifestTimeline('faca_limpa', 0, true);
  assert.equal(m0.progress, 0);
  assert.equal(m0.isConfirmed, false);
  assert.deepEqual(mMidA, mMidB, 'Frozen elapsedMs during pause must reproduce identical interpolated frame');
  assert.ok(mMidA.progress > 0 && mMidA.progress < 1);
  assert.equal(mEnd.isConfirmed, true);
  assert.equal(mEnd.moment, 2);
  assert.equal(mReduced.isConfirmed, true);
  assert.equal(mReduced.progress, 1);

  const cMid = evaluateRuptura1ClothTimeline(RUPTURA1_ASSISTED_CLOTH_DURATION_MS / 2, false);
  const cEnd = evaluateRuptura1ClothTimeline(RUPTURA1_ASSISTED_CLOTH_DURATION_MS, false);
  const cReduced = evaluateRuptura1ClothTimeline(0, true);
  assert.ok(cMid.pullRatio > 0.2 && cMid.pullRatio < 0.9);
  assert.equal(cMid.isUncovered, false);
  assert.equal(cEnd.isUncovered, true);
  assert.equal(cReduced.isUncovered, true);

  // Item 20: 4-stage pause-safe spatial traversal from Cup 017 -> Ruptura I
  const seenStages: string[] = [];
  for (let ms = 0; ms <= RUPTURA1_TRAVERSAL_TOTAL_MS; ms += 120) {
    const t = evaluateRuptura1TraversalTimeline(ms, false);
    if (seenStages[seenStages.length - 1] !== t.stageId) {
      seenStages.push(t.stageId);
    }
  }
  assert.deepEqual(seenStages, ['approach_door', 'cellar_threshold', 'stair_descent', 'chamber_entry']);
  const tStart = evaluateRuptura1TraversalTimeline(0, false);
  const tDone = evaluateRuptura1TraversalTimeline(RUPTURA1_TRAVERSAL_TOTAL_MS, false);
  const tReduced = evaluateRuptura1TraversalTimeline(0, true);
  assert.ok(tStart.cafeAudioGain > tDone.cafeAudioGain);
  assert.ok(tDone.cellarAudioGain > tStart.cellarAudioGain);
  assert.equal(tDone.isComplete, true);
  assert.equal(tReduced.isComplete, true);

  // BLOCO V (Item 25): Cup 011 direct doorway abrupt approach triggers defensive retreat without erasing bowl placement
  let w11 = enterEpisode(createInitialWorldState(), '011');
  w11 = placeWaterBowlIn011(w11, { x: 66, y: 78 }).world;
  const abrupt = approachAnimalAbruptlyIn011(w11);
  assert.equal(abrupt.changed, true);
  assert.equal(abrupt.world.encounter011.animalState, 'retreated');
  assert.equal(abrupt.world.encounter011.bowlPlacedNearDoor, true);
});

test('v46 BLOCO V (Items 21–26): contextual detail focus options cover 002–015 with discreet perceptual cues and zero numeric spoilers', async () => {
  const {
    getContextualDetailOptionsForEpisode,
    resolveContextualDetailCamera,
  } = await import('../components/encounter/encounterStageAssets');

  for (const epId of ['002', '003', '004', '006', '011', '012', '014', '015'] as const) {
    const opts = getContextualDetailOptionsForEpisode(epId);
    assert.ok(opts.length >= 1, `Episode ${epId} must expose contextual detail options`);
    for (const opt of opts) {
      assert.ok(opt.observationCue && opt.observationCue.length > 10, `${epId}:${opt.id} must have observationCue`);
      assert.equal(/[%°]|\d+/.test(opt.observationCue!), false, `${epId}:${opt.id} cue must not expose raw numbers/angles/%`);
      const resolved = resolveContextualDetailCamera({
        episodeId: epId,
        framing: 'plano_detalhe',
        selectedDetailTarget: opt.id,
      });
      assert.equal(resolved.activeTargetId, opt.id);
      assert.equal(resolved.activeObservationCue, opt.observationCue);
    }
  }

  // Cup 011 door detail must pan rightward (negative translateX) toward the right-side low doorway
  const cam011Door = resolveContextualDetailCamera({
    episodeId: '011',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'door',
  });
  assert.ok(cam011Door.translateX < 0, 'Cup 011 door detail camera must pan toward the right doorway');
});

test('v46 BLOCO VI Item 27: persistent cafe POIs support close-up observation with preserved identity and zero progression mutation', async () => {
  const { resolvePersistentCafePOIInspection, resolvePersistentCafePOIs } = await import(
    './progressiveHintsHelpers'
  );
  const { buildStageFocalCameraTransform } = await import(
    '../components/encounter/encounterStageAssets'
  );

  // Before Cup 003/004 completion: shelf Medo jar and adult chair are not authorized yet
  const w002 = enterEpisode(createInitialWorldState(), '002');
  const pois002 = resolvePersistentCafePOIs(w002, '002');
  assert.equal(pois002.showMedoShelfJar, false);
  assert.equal(pois002.showAdultChair, false);
  assert.equal(resolvePersistentCafePOIInspection(w002, '002', 'medo_jar'), null);
  assert.equal(resolvePersistentCafePOIInspection(w002, '002', 'adult_chair'), null);

  // After Cups 003 and 004 completed, during Cup 006: all 3 persistent POIs are observable
  let w006 = enterEpisode(createInitialWorldState(), '006');
  w006 = {
    ...w006,
    dramaturgia: {
      ...w006.dramaturgia,
      completedEpisodes: ['001', '002', '003', '004', '005'],
      medoLabeled: true,
    },
  };
  const beforeSnapshot = JSON.stringify(w006);

  const pois006 = resolvePersistentCafePOIs(w006, '006');
  assert.equal(pois006.showMedoShelfJar, true);
  assert.equal(pois006.showAdultChair, true);
  assert.equal(pois006.showCellarDoorRegion, true);

  const medoInspection = resolvePersistentCafePOIInspection(w006, '006', 'medo_jar');
  assert.ok(medoInspection, 'Medo jar close-up spec must resolve after Cup 003');
  assert.equal(medoInspection.preservedLabel, 'Medo');
  assert.ok(medoInspection.cameraScale > 1.2);
  const medoCam = buildStageFocalCameraTransform(
    medoInspection.focalX,
    medoInspection.focalY,
    medoInspection.cameraScale
  );
  assert.equal(medoCam.scale, medoInspection.cameraScale);

  const chairInspection = resolvePersistentCafePOIInspection(w006, '006', 'adult_chair');
  assert.ok(chairInspection, 'Adult chair close-up spec must resolve after Cup 004');
  assert.equal(chairInspection.id, 'adult_chair');
  assert.ok(chairInspection.continuityNote.length > 12);

  const doorInspection = resolvePersistentCafePOIInspection(w006, '006', 'cellar_door');
  assert.ok(doorInspection, 'Cellar door close-up spec must resolve on ambient mornings');
  assert.equal(doorInspection.id, 'cellar_door');

  // Observing POIs must never mutate world progression or create side quests
  assert.equal(JSON.stringify(w006), beforeSnapshot);
});

test('v46 BLOCO VI Item 28: Cup 016 shelf holds strictly the 4 canonical vestiges, responds smoothly to lantern light, and concludes with >= 1 recognized vestige', async () => {
  const { evaluateCellarObjectReveal016 } = await import('./morningsPortal1Late');

  // Strictly the 4 canonical vestiges — zero extra decorative objects
  const shelfIds = Object.keys(SHELF_ITEM_POSITIONS_016).sort();
  assert.deepEqual(shelfIds, ['faca_limpa', 'frasco_medo', 'guardanapo_nao', 'pano_manchado']);

  // Lantern proximity monotonically increases chiaroscuro illumination
  const medoPos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  const nearLit = evaluateCellarObjectReveal016(
    { lanternLit: true, descentView: 'cellar_steps', lanternX: medoPos.x, lanternY: medoPos.y, inspectedShelfItems: [] },
    'frasco_medo'
  );
  const midLit = evaluateCellarObjectReveal016(
    { lanternLit: true, descentView: 'cellar_steps', lanternX: medoPos.x + 14, lanternY: medoPos.y, inspectedShelfItems: [] },
    'frasco_medo'
  );
  const farLit = evaluateCellarObjectReveal016(
    { lanternLit: true, descentView: 'cellar_steps', lanternX: 10, lanternY: 90, inspectedShelfItems: [] },
    'frasco_medo'
  );
  assert.ok(nearLit.revealClarity > midLit.revealClarity);
  assert.ok(midLit.revealClarity > farLit.revealClarity);
  assert.equal(nearLit.inBeamRange, true);
  assert.equal(farLit.inBeamRange, false);

  // Full legitimate path recognizing strictly 1 vestige (never requiring all 4)
  let w = enterEpisode(createInitialWorldState(), '016');
  w = lightLanternIn016(w).world;
  w = setCellarDescentViewIn016(w, 'door_threshold').world;
  w = moveLanternBeamIn016(w, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  w = setCellarDescentViewIn016(w, 'cellar_steps').world;
  w = moveLanternBeamIn016(w, medoPos.x, medoPos.y).world;
  w = inspectCellarShelfItemIn016(w, 'frasco_medo').world;
  assert.deepEqual(w.encounter016.inspectedShelfItems, ['frasco_medo']);

  const done = advancePortal1LateMorning(w, '016', 'c016_concluir');
  assert.equal(done.changed, true);
  assert.equal(done.world.dramaturgia.completedEpisodes.includes('016'), true);
});

test('v46 BLOCO VI Item 29: all 10 Ruptura I paths conclude identically and immediately unlock verbatim O Exílio with zero extra gate', () => {
  const all10Paths = [
    'faca_limpa',
    'frasco_medo',
    'pano_escuro',
    'cadeira_vazia',
    'xicara_rachada',
    'lamparina',
    'silencio',
    'guardanapo_rasgado',
    'sal',
    'gota_cafe',
  ] as const;

  const expectedExilio = getAnatomiaUnveiling('nigredo_1_exilio');
  assert.ok(expectedExilio?.manuscriptParagraphs && expectedExilio.manuscriptParagraphs.length > 50);

  for (const pathObj of all10Paths) {
    let w = createInitialWorldState();
    w = {
      ...w,
      dramaturgia: {
        ...w.dramaturgia,
        completedEpisodes: [
          '001', '002', '003', '004', '005', '006', '007', '008',
          '009', '010', '011', '012', '013', '014', '015', '016', '017',
        ],
      },
    };
    w = enterEpisode(w, 'ruptura_1');
    assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

    w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_uncover');
    w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_approach', pathObj);
    w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_confirm_manifest');
    w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_seal');
    w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_conclude');

    assert.equal(w.dramaturgia.completedEpisodes.includes('ruptura_1'), true, `${pathObj} must conclude ruptura_1`);
    assert.equal(
      isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'),
      true,
      `${pathObj} must immediately unlock O Exílio without any extra step`
    );
    const exilio = getAnatomiaUnveiling('nigredo_1_exilio');
    assert.deepEqual(exilio?.manuscriptParagraphs, expectedExilio.manuscriptParagraphs);
  }
});

test('v46 BLOCO VI Item 30: literary reader persists block anchors across save/load, migrates legacy ratios, and resumes narration from the last started paragraph', async () => {
  const {
    buildNarrationParagraphQueue,
    DESVELAMENTO_I_EXILIO_BLOCKS,
    resolveAnatomiaReadingAnchor,
    resolveNarrationResumeIndex,
    resolveStartingNarrationSegmentForBlock,
    saveAnatomiaReadingAnchor,
    saveAnatomiaReadingProgress,
  } = await import('./anatomiaInvisivel');

  const exilio = getAnatomiaUnveiling('nigredo_1_exilio');
  assert.ok(exilio, 'O Exílio spec must exist');
  const totalBlocks = DESVELAMENTO_I_EXILIO_BLOCKS.length;

  // 1. Verbatim preservation: narration queue includes opening lead + every non-separator block unchanged
  const queue = buildNarrationParagraphQueue(exilio);
  const nonSepBlocks = DESVELAMENTO_I_EXILIO_BLOCKS.filter((b) => b.kind !== 'separator');
  assert.equal(queue.length, nonSepBlocks.length + 1);
  assert.equal(queue[0].blockIndex, -1);
  assert.equal(queue[1].text, nonSepBlocks[0].text);
  assert.equal(queue[queue.length - 1].text, nonSepBlocks[nonSepBlocks.length - 1].text);
  assert.equal(
    queue[queue.length - 1].text,
    'Na manhã seguinte, tentei colocar cada coisa no lugar. Foi assim que descobri o tamanho do meu medo.'
  );

  // 2. Saving a block anchor persists both blockIndex/offsetRatio and legacy scrollRatio across save/load
  const storage = createMemoryStorage();
  let w = createInitialWorldState();
  w = saveAnatomiaReadingAnchor(w, 'nigredo_1_exilio', {
    blockIndex: 27,
    offsetRatio: 0.34,
    scrollRatio: 0.412,
  });
  saveWorldToSlot('slot_1', w, { label: 'Reader anchor test', storage });
  const reloaded = loadWorldFromSlot('slot_1', storage);
  assert.equal(reloaded.ok, true);
  assert.ok(reloaded.state);

  const resolvedAnchor = resolveAnatomiaReadingAnchor(reloaded.state, 'nigredo_1_exilio', totalBlocks);
  assert.equal(resolvedAnchor.blockIndex, 27);
  assert.equal(resolvedAnchor.offsetRatio, 0.34);
  assert.equal(resolvedAnchor.scrollRatio, 0.412);
  assert.equal(reloaded.state.personalNotebook.anatomiaReadingPositions?.nigredo_1_exilio, 0.412);

  // 3. Legacy scrollRatio-only save gracefully infers a proportional blockIndex
  const legacyWorld = saveAnatomiaReadingProgress(createInitialWorldState(), 'nigredo_1_exilio', 0.5);
  const migratedAnchor = resolveAnatomiaReadingAnchor(legacyWorld, 'nigredo_1_exilio', totalBlocks);
  assert.equal(migratedAnchor.scrollRatio, 0.5);
  assert.ok(migratedAnchor.blockIndex > 20 && migratedAnchor.blockIndex < totalBlocks - 10);

  // 4. Narration resume stays on the last started paragraph instead of restarting at segment 0
  assert.equal(resolveNarrationResumeIndex(14, queue.length), 14);
  assert.equal(resolveNarrationResumeIndex(queue.length + 50, queue.length), queue.length - 1);
  assert.equal(resolveNarrationResumeIndex(null, queue.length), 0);
  const segForBlock27 = resolveStartingNarrationSegmentForBlock(queue, 27);
  assert.ok(segForBlock27 > 0 && queue[segForBlock27].blockIndex >= 27);
});

test('v47 BLOCOs I–VI: unified 600x800 mirror cover geometry, silence montage, Cup 011 zero-gap reachable bounds + decoupling, tightened blade & porcelain bands, and 4-stage acoustics', async () => {
  const {
    computeMirrorCanvasCoverTransform,
    evaluateRuptura1ManifestTimeline,
    evaluateSilenceMontageTimeline,
    MIRROR_CANVAS_HEIGHT,
    MIRROR_CANVAS_WIDTH,
    resolveRuptura1ManifestRhythm,
    resolveRuptura1TraversalStageAcoustics,
  } = await import('./ruptura1Helpers');
  const {
    ANIMAL_011_DRINK_STAGE_BOUNDS,
    computeAnimal011StagePlacement,
    computeCordGeometry015,
    DOOR_ZONE_REACHABLE_BOUNDS_011,
    getKnifeCenterForBladePoint015,
    getPortal1LateMorningStep,
    isKnifeOnCordZone015,
    isValidDoorZone011,
    KNIFE_SPRITE_GEOMETRY_015,
  } = await import('./morningsPortal1Late');
  const {
    resolveContrastCup006RenderState,
    resolveMarkedCup014RenderState,
  } = await import('./progressiveHintsHelpers');

  // 1. Unified 600×800 mirror cover transform (Item 1)
  assert.equal(MIRROR_CANVAS_WIDTH, 600);
  assert.equal(MIRROR_CANVAS_HEIGHT, 800);
  const coverWide = computeMirrorCanvasCoverTransform(300, 300);
  assert.equal(coverWide.scale, 0.5);
  assert.equal(coverWide.offsetX, 0);
  assert.equal(coverWide.offsetY, -50);
  const coverTall = computeMirrorCanvasCoverTransform(240, 400);
  assert.equal(coverTall.scale, 0.5);
  assert.equal(coverTall.offsetX, -30);
  assert.equal(coverTall.offsetY, 0);

  // 2. Silence montage duration, per-fragment localProgress & culminating synthesis (Item 8)
  assert.equal(resolveRuptura1ManifestRhythm('silencio', false).confirmMs, 8800);
  const silMid = evaluateSilenceMontageTimeline(0.45);
  assert.ok(silMid.fragments[silMid.activeFragmentId].localProgress > 0);
  const silEnd = evaluateSilenceMontageTimeline(1);
  assert.equal(silEnd.isSettled, true);
  assert.equal(silEnd.synthesisWeight, 1);
  const silReduced = evaluateRuptura1ManifestTimeline('silencio', 0, true);
  assert.equal(silReduced.isConfirmed, true);

  // 3. Cup 011 reachable bowl bounds guarantee 0.00% muzzle-to-water detachment across the ENTIRE valid grid (Item 10)
  for (let x = DOOR_ZONE_REACHABLE_BOUNDS_011.xMin; x <= DOOR_ZONE_REACHABLE_BOUNDS_011.xMax; x += 4) {
    for (let y = DOOR_ZONE_REACHABLE_BOUNDS_011.yMin; y <= DOOR_ZONE_REACHABLE_BOUNDS_011.yMax; y += 5) {
      assert.equal(isValidDoorZone011({ x, y }), true, `(${x},${y}) should be valid`);
      const drinkPlacement = computeAnimal011StagePlacement('consumption', { x, y }, {
        consumptionSettled: false,
      });
      assert.ok(
        drinkPlacement.leftPct >= ANIMAL_011_DRINK_STAGE_BOUNDS.leftMin &&
          drinkPlacement.leftPct <= ANIMAL_011_DRINK_STAGE_BOUNDS.leftMax,
        `Drink leftPct within bounds for bowl (${x},${y})`
      );
      assert.ok(
        Math.abs(drinkPlacement.muzzleStagePos.x - drinkPlacement.bowlWaterSurfacePos.x) < 0.05 &&
          Math.abs(drinkPlacement.muzzleStagePos.y - drinkPlacement.bowlWaterSurfacePos.y) < 0.05,
        `Muzzle detached at bowl (${x},${y}): muzzle (${drinkPlacement.muzzleStagePos.x},${drinkPlacement.muzzleStagePos.y}) vs water (${drinkPlacement.bowlWaterSurfacePos.x},${drinkPlacement.bowlWaterSurfacePos.y})`
      );
      assert.equal(drinkPlacement.isBowlAnchored, true);
    }
  }
  // Out-of-reach coordinates outside DOOR_ZONE_REACHABLE_BOUNDS_011 must be rejected
  assert.equal(isValidDoorZone011({ x: 40, y: 78 }), false);
  assert.equal(isValidDoorZone011({ x: 86, y: 78 }), false);

  // 4. Cup 011 continuous approach glide + post-consumption decoupling (Items 9 & 11)
  const approach0 = computeAnimal011StagePlacement('approaching', { x: 64, y: 76 }, {
    approachProgress: 0,
  });
  const approachHalf = computeAnimal011StagePlacement('approaching', { x: 64, y: 76 }, {
    approachProgress: 0.5,
  });
  const approachFull = computeAnimal011StagePlacement('approaching', { x: 64, y: 76 }, {
    approachProgress: 1,
  });
  assert.ok(approach0.leftPct > approachHalf.leftPct && approachHalf.leftPct > approachFull.leftPct);

  const settledA = computeAnimal011StagePlacement('consumption', { x: 54, y: 74 }, {
    consumptionSettled: true,
  });
  const settledB = computeAnimal011StagePlacement('consumption', { x: 76, y: 84 }, {
    consumptionSettled: true,
  });
  assert.equal(settledA.isBowlAnchored, false);
  assert.equal(settledA.leftPct, settledB.leftPct, 'Moving bowl after drinking finishes must NEVER drag the settled animal');
  assert.equal(settledA.topPct, settledB.topPct);

  // 5. Cup 011 non-spoiler choice wording (Item 12)
  let w11 = enterEpisode(createInitialWorldState(), '011');
  w11 = { ...w11, encounter011: { ...w11.encounter011, stepId: 'm011_aproximacao_espaco' } };
  const step11 = getPortal1LateMorningStep(w11, '011');
  const calmChoice = step11.choices.find((c) => c.id === 'c011_recuar_dar_espaco');
  assert.ok(calmChoice);
  assert.equal(calmChoice.label.toLowerCase().includes('dar espaço'), false);

  // 6. Cup 015 tightened 24px blade tolerance rejects visibly distant ~30px miss while accepting direct contact (Item 19)
  const cupPos15 = { x: 38, y: 58 };
  const cordGeo15 = computeCordGeometry015({ cupX: cupPos15.x, cupY: cupPos15.y, cordCut: false });
  const exactCenter15 = getKnifeCenterForBladePoint015(cordGeo15.curveMidpoint);
  assert.equal(isKnifeOnCordZone015(exactCenter15, cupPos15), true);
  // Shift knife clear of the diagonal blade span so the closest blade point lies ~30px off the cord (would pass old 34px tolerance, MUST reject under tightened 24px tolerance)
  const distantMiss15 = { x: exactCenter15.x + 2.4, y: exactCenter15.y + 4.8 };
  assert.equal(isKnifeOnCordZone015(distantMiss15, cupPos15), false);
  assert.equal(KNIFE_SPRITE_GEOMETRY_015.cordContactTolerancePx, 24);

  // 7. Tightened Cups 006 & 014 porcelain transition bands (Item 17)
  const cup006Canon = resolveContrastCup006RenderState(90);
  assert.equal(cup006Canon.wRim, 1);
  assert.equal(cup006Canon.wExterior, 0);
  assert.equal(cup006Canon.wInterior, 0);
  const cup014Canon = resolveMarkedCup014RenderState(30);
  assert.equal(cup014Canon.wMarked, 1);
  assert.equal(cup014Canon.wOblique, 0);
  const cup014Mid = resolveMarkedCup014RenderState(45);
  assert.ok(cup014Mid.wMarked > 0.3 && cup014Mid.wOblique > 0.3);

  // 8. 4-stage traversal acoustic progression (Item 22)
  const ac1 = resolveRuptura1TraversalStageAcoustics('approach_door', 0);
  const ac2 = resolveRuptura1TraversalStageAcoustics('cellar_threshold', 0.5);
  const ac3 = resolveRuptura1TraversalStageAcoustics('stair_descent', 0.5);
  const ac4 = resolveRuptura1TraversalStageAcoustics('chamber_entry', 1);
  assert.ok(ac1.tableAmbienceWeight > ac2.tableAmbienceWeight && ac2.tableAmbienceWeight > ac3.tableAmbienceWeight);
  assert.ok(ac1.reverbDepth < ac2.reverbDepth && ac2.reverbDepth < ac3.reverbDepth && ac3.reverbDepth < ac4.reverbDepth);
  assert.ok(ac1.subterraneanWeight < ac2.subterraneanWeight && ac2.subterraneanWeight < ac3.subterraneanWeight && ac3.subterraneanWeight < ac4.subterraneanWeight);
  assert.equal(ac1.entryCue, 'table_recede');
  assert.equal(ac2.entryCue, 'threshold_air');
  assert.equal(ac3.entryCue, 'stone_steps');
  assert.equal(ac4.entryCue, 'chamber_resonance');
});





