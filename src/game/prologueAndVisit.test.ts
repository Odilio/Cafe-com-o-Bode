import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPrologueMovement,
  isFinalPrologueMovement,
  nextPrologueIndex,
  prevPrologueIndex,
  PROLOGUE_MOVEMENTS,
} from './prologue';
import {
  beginNextVisitFromInterval,
  canDepartCurrentVisit,
  completeFarewellToInterval,
  departCurrentVisit,
  getAuthoredReturnOpening,
  getVisitDepartureScript,
  resolveNextAvailableMorning,
  returnToSameVisitFromFarewell,
} from './visitLifecycle';
import { createInitialWorldState, hydrateWorldState } from './storage';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
} from './encounter001';
import { advanceEncounter002, getEncounter002Step, toggleClothFilterIn002 } from './mornings';
import { WorldState } from './types';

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
  return w;
}

test('Prologue has 5 canonical movements plus Portal I opening card with bounded navigation', () => {
  assert.equal(PROLOGUE_MOVEMENTS.length, 6);
  assert.equal(PROLOGUE_MOVEMENTS[0].id, 'm1_dois_bodes');
  assert.equal(PROLOGUE_MOVEMENTS[1].id, 'm2_maos_faltas');
  assert.equal(PROLOGUE_MOVEMENTS[2].id, 'm3_deserto');
  assert.equal(PROLOGUE_MOVEMENTS[3].id, 'm4_retorno');
  assert.equal(PROLOGUE_MOVEMENTS[4].id, 'm5_cadeira_xicara');
  assert.equal(PROLOGUE_MOVEMENTS[5].id, 'm6_portal_abertura');

  // Movement 1-3 are desert wind; Movement 5 blends toward rain; Movement 6 opens rainy street & Portal I
  assert.equal(PROLOGUE_MOVEMENTS[0].rainBlend, 0);
  assert.equal(PROLOGUE_MOVEMENTS[2].acousticEnv, 'desert');
  assert.ok(PROLOGUE_MOVEMENTS[2].rainBlend < 0.2);
  assert.ok(PROLOGUE_MOVEMENTS[4].rainBlend > 0.3);
  assert.equal(PROLOGUE_MOVEMENTS[5].acousticEnv, 'street');
  assert.equal(PROLOGUE_MOVEMENTS[5].rainBlend, 1);

  assert.equal(prevPrologueIndex(0), 0);
  assert.equal(nextPrologueIndex(0), 1);
  assert.equal(nextPrologueIndex(PROLOGUE_MOVEMENTS.length - 1), PROLOGUE_MOVEMENTS.length - 1);
  assert.equal(isFinalPrologueMovement(PROLOGUE_MOVEMENTS.length - 1), true);
  assert.equal(isFinalPrologueMovement(2), false);
  assert.equal(getPrologueMovement(-5).id, 'm1_dois_bodes');
  assert.equal(getPrologueMovement(99).id, 'm6_portal_abertura');
});

test('Departure is blocked until active morning is legitimately completed', () => {
  const initial = enterCafeIntoEncounter001(createInitialWorldState()).world;
  assert.equal(canDepartCurrentVisit(initial), false);
  assert.equal(resolveNextAvailableMorning(initial), null);
  const unchanged = departCurrentVisit(initial);
  assert.equal(unchanged.visit.phase, 'active');
  assert.equal(unchanged.visit.pendingNextEpisodeId, null);
});

test('Shared visit lifecycle cleanly separates conclusion, lingering, farewell, interval, save/reload, and voluntary return', () => {
  const world = completeMorning001();

  assert.ok(world.dramaturgia.completedEpisodes.includes('001'));
  assert.equal(world.visit.phase, 'lingering');
  assert.equal(canDepartCurrentVisit(world), true);
  assert.equal(resolveNextAvailableMorning(world), '002');

  // Departing enters Farewell without auto-starting 002
  const farewellState = departCurrentVisit(world);
  assert.equal(farewellState.dramaturgia.activeEpisodeId, '001');
  assert.equal(farewellState.visit.phase, 'departed');
  assert.equal(farewellState.visit.farewellCompleted, false);
  assert.equal(farewellState.visit.pendingNextEpisodeId, '002');

  // Player can change their mind during farewell and return to lingering in the same morning
  const stayed = returnToSameVisitFromFarewell(farewellState);
  assert.equal(stayed.visit.phase, 'lingering');
  assert.equal(stayed.dramaturgia.activeEpisodeId, '001');

  // Stepping outside completes farewell and enters the temporal interval
  const intervalState = completeFarewellToInterval(departCurrentVisit(stayed));
  assert.equal(intervalState.visit.phase, 'departed');
  assert.equal(intervalState.visit.farewellCompleted, true);
  assert.equal(intervalState.visit.pendingNextEpisodeId, '002');
  assert.equal(intervalState.dramaturgia.activeEpisodeId, '001');

  // Save/reload round-trip preserves interval state WITHOUT auto-starting 002
  const serialized = JSON.parse(JSON.stringify(intervalState));
  const reloaded = hydrateWorldState(serialized);
  assert.equal(reloaded.visit.phase, 'departed');
  assert.equal(reloaded.visit.farewellCompleted, true);
  assert.equal(reloaded.visit.pendingNextEpisodeId, '002');
  assert.equal(reloaded.dramaturgia.activeEpisodeId, '001');

  // Voluntary return from interval begins 002 once and only once
  const morning002 = beginNextVisitFromInterval(reloaded);
  assert.equal(morning002.dramaturgia.activeEpisodeId, '002');
  assert.equal(morning002.visit.phase, 'active');
  assert.equal(morning002.visit.pendingNextEpisodeId, null);
  assert.equal(morning002.visit.farewellCompleted, false);
  assert.equal(morning002.encounter002.framing, 'plano_encontro');

  // Calling beginNextVisitFromInterval again is a safe no-op
  const duplicateCall = beginNextVisitFromInterval(morning002);
  assert.equal(duplicateCall, morning002);
});

test('Continuity traces (stained cloth & coffee habit) survive interval from 002 into 003 and rest cleanly after 003', () => {
  let world = completeMorning001();
  world = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(world)));
  assert.equal(world.dramaturgia.activeEpisodeId, '002');

  // Stain the burgundy cloth in 002 and walk 002 to legitimate conclusion
  world = toggleClothFilterIn002(world, true).world;
  assert.equal(world.dramaturgia.sceneRuntime.clothStained, true);

  for (let i = 0; i < 20 && !world.dramaturgia.completedEpisodes.includes('002'); i++) {
    const step = getEncounter002Step(world);
    if (step.choices.length === 0) break;
    world = advanceEncounter002(world, step.choices[0].id).world;
  }
  assert.ok(world.dramaturgia.completedEpisodes.includes('002'));

  const interval23 = completeFarewellToInterval(departCurrentVisit(world));
  assert.equal(interval23.visit.pendingNextEpisodeId, '003');
  const script23 = getVisitDepartureScript(interval23);
  assert.ok(
    script23.continuityTraces.some((t) => t.toLowerCase().includes('pano bordô')),
    'Interval between 002 and 003 should record the stained burgundy cloth trace'
  );

  // Return voluntarily to Morning 003
  const morning003 = beginNextVisitFromInterval(interval23);
  assert.equal(morning003.dramaturgia.activeEpisodeId, '003');
  assert.equal(morning003.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(morning003.visit.phase, 'active');

  // Authored return openings are contextual per morning
  assert.equal(getAuthoredReturnOpening('001').startsInWideHall, true);
  assert.equal(getAuthoredReturnOpening('002').startsInWideHall, false);
  assert.equal(getAuthoredReturnOpening('003').startsInWideHall, false);
});
