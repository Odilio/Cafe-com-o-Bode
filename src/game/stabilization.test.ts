import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEpisodeAction,
  concludeEpisode,
  enterEpisode,
  getEpisodeImplementationStatus,
  recordReferenceReading,
} from './dramaturgia';
import {
  advanceEncounter001,
  askEverydayTopicInEncounter001,
  enterCafeIntoEncounter001,
  EVERYDAY_TOPICS_001,
  getEncounter001Step,
} from './encounter001';
import { advancePortal1LateMorning } from './morningsPortal1Late';
import { getDialogueNode } from './narrative';
import { isCupGestureSatisfiedByWorld } from './portal1';
import {
  advanceContemplativeScene,
  beginContemplativeScene,
  canAccessLimiarPerspective,
  canEnterRuptura1Chamber,
  completeArrivalFromRain,
  executeSceneAction,
  navigateToPerspective,
  syncScene014FromTable,
} from './scenes';
import { evaluateTableSimulation } from './simulation';
import { createInitialWorldState, hydrateWorldState } from './storage';

test('Cadeira Pequena stays facing wall across Portal I & 009 and turns sideways ONLY on Ruptura II', () => {
  const fresh = createInitialWorldState();
  assert.equal(fresh.dramaturgia.smallChairOrientation, 'wall');
  assert.equal(fresh.dramaturgia.cadeiraPequenaSideways, false);
  assert.equal(fresh.cadeiraTurned, false);

  // Xícara 009 (A Cadeira Vazia) checks adultChairPlaced, NEVER cadeiraTurned
  const withCorruptedTurn = { ...fresh, cadeiraTurned: true };
  assert.equal(
    isCupGestureSatisfiedByWorld('009', withCorruptedTurn, evaluateTableSimulation(fresh.tableObjects)),
    false
  );
  const withAdultChair = {
    ...fresh,
    dramaturgia: { ...fresh.dramaturgia, adultChairPlaced: true },
  };
  assert.equal(
    isCupGestureSatisfiedByWorld('009', withAdultChair, evaluateTableSimulation(fresh.tableObjects)),
    true
  );

  // Entering Ruptura II does NOT turn the chair yet
  const enteredR2 = enterEpisode(fresh, 'ruptura_2');
  assert.equal(enteredR2.dramaturgia.smallChairOrientation, 'wall');
  assert.equal(enteredR2.dramaturgia.cadeiraPequenaSideways, false);
  assert.equal(enteredR2.cadeiraTurned, false);

  // Enacting Ruptura II turns all synchronized fields atomically
  const enactedR2 = applyEpisodeAction(enteredR2, 'ruptura_2', 'primary');
  assert.equal(enactedR2.dramaturgia.smallChairOrientation, 'side');
  assert.equal(enactedR2.dramaturgia.cadeiraPequenaSideways, true);
  assert.equal(enactedR2.cadeiraTurned, true);
});

test('Legacy save hydration heals premature cadeiraTurned while preserving campaign progress', () => {
  const base = createInitialWorldState();
  const legacyPreR2 = hydrateWorldState({
    ...base,
    cadeiraTurned: true,
    hasMetBode: true,
    dramaturgia: {
      ...base.dramaturgia,
      completedEpisodes: ['001', '002'],
      cadeiraPequenaSideways: true,
    },
  });
  assert.equal(legacyPreR2.hasMetBode, true);
  assert.deepEqual(legacyPreR2.dramaturgia.completedEpisodes, ['001', '002']);
  assert.equal(legacyPreR2.dramaturgia.smallChairOrientation, 'wall');
  assert.equal(legacyPreR2.dramaturgia.cadeiraPequenaSideways, false);
  assert.equal(legacyPreR2.cadeiraTurned, false);

  const legacyPostR2 = hydrateWorldState({
    ...base,
    cadeiraTurned: false,
    dramaturgia: {
      ...base.dramaturgia,
      completedEpisodes: ['ruptura_2'],
      cadeiraPequenaSideways: false,
    },
  });
  assert.equal(legacyPostR2.dramaturgia.smallChairOrientation, 'side');
  assert.equal(legacyPostR2.dramaturgia.cadeiraPequenaSideways, true);
  assert.equal(legacyPostR2.cadeiraTurned, true);
});

test('Limiar & Ruptura I gating blocks premature cellar entry after 001-006 and unlocks canonically', () => {
  let w = createInitialWorldState();
  w = {
    ...w,
    hasMetBode: true,
    dramaturgia: {
      ...w.dramaturgia,
      activeEpisodeId: '002',
      completedEpisodes: ['001'],
      sceneRuntime: {
        ...w.dramaturgia.sceneRuntime,
        arrivedFromRain: true,
        cellarDoorDiscovered: true,
      },
    },
  };

  assert.equal(canEnterRuptura1Chamber(w), false);
  assert.equal(canAccessLimiarPerspective(w), false);

  const blocked = navigateToPerspective(w, 'limiar');
  assert.notEqual(blocked.perspective, 'limiar');

  // Dialogue must NOT offer go_limiar prematurely and must NOT contain Ruptura II quote
  const bodeIntro = getDialogueNode('bode', 'bode_intro', w);
  assert.equal(
    bodeIntro.choices.some((c) => c.effect === 'go_limiar'),
    false
  );
  const bodeLimiar = getDialogueNode('bode', 'bode_limiar_reply', w);
  assert.equal(bodeLimiar.text.toLowerCase().includes('entre sem corrigir'), false);
  assert.equal(
    bodeLimiar.choices.some((c) => c.effect === 'go_limiar'),
    false
  );

  // Cadeira dialogue must never offer shift_cadeira
  const cadeiraNode = getDialogueNode('cadeira', 'cadeira_intro', w);
  assert.equal(
    cadeiraNode.choices.some((c) => c.effect === 'shift_cadeira'),
    false
  );

  // Active 007 allows threshold-only Limiar, NOT Ruptura I chamber
  const w007 = enterEpisode(w, '007');
  assert.equal(canAccessLimiarPerspective(w007), true);
  assert.equal(canEnterRuptura1Chamber(w007), false);

  // Completing 017 legitimately unlocks Ruptura I chamber canonically
  let wAfter017 = enterEpisode(w, '017');
  wAfter017 = advancePortal1LateMorning(wAfter017, '017', 'c017_aproximar_mesa').world;
  wAfter017 = advancePortal1LateMorning(wAfter017, '017', 'c017_seguir_xicara_marcada').world;
  wAfter017 = advancePortal1LateMorning(wAfter017, '017', 'c017_ouvir_voz_porta').world;
  wAfter017 = advancePortal1LateMorning(wAfter017, '017', 'c017_concluir').world;
  assert.equal(canEnterRuptura1Chamber(wAfter017), true);
  assert.equal(canAccessLimiarPerspective(wAfter017), true);

  // Direct Ruptura I sandbox entry also unlocks chamber cleanly
  const wSandboxR1 = enterEpisode(w, 'ruptura_1');
  assert.equal(canEnterRuptura1Chamber(wSandboxR1, { isSandbox: true }), true);
});

test('Scene 001 event authority enforces arrival before first coffee and guards cellar door during seated encounter', () => {
  const outside = createInitialWorldState();
  const earlyCoffee = executeSceneAction(outside, '001', 'serve_first_coffee');
  assert.equal(earlyCoffee.applied, false);
  assert.equal(earlyCoffee.world.dramaturgia.sceneRuntime.scene001FirstCoffeeServed, false);

  const arrived = completeArrivalFromRain(outside);
  const served = executeSceneAction(arrived, '001', 'serve_first_coffee');
  assert.equal(served.applied, true);
  assert.equal(served.world.dramaturgia.sceneRuntime.scene001FirstCoffeeServed, true);

  // During active seated encounter before Mov VII, discover_cellar_door cannot prematurely short-circuit
  const seated = enterCafeIntoEncounter001(outside).world;
  const prematureDoor = executeSceneAction(seated, '001', 'discover_cellar_door');
  assert.equal(prematureDoor.applied, false);
  assert.equal(prematureDoor.world.dramaturgia.completedEpisodes.includes('001'), false);
});

test('Encounter 001 optional everyday micro-conversations respect Bode persona and never hijack canonical beat', () => {
  assert.equal(EVERYDAY_TOPICS_001.length, 3);
  const w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  const stepBefore = w.encounter001.stepId;

  const r1 = askEverydayTopicInEncounter001(w, 'chuva_manha');
  assert.equal(r1.changed, true);
  assert.equal(r1.world.encounter001.stepId, stepBefore);
  assert.ok(r1.world.encounter001.activeEverydayReply);
  assert.ok(r1.world.encounter001.exploredEverydayTopics.includes('chuva_manha'));

  // Advancing canonical beat clears the everyday reply cleanly
  const firstChoiceId = getEncounter001Step(r1.world).choices[0]?.id;
  assert.ok(firstChoiceId);
  const advanced = advanceEncounter001(r1.world, firstChoiceId);
  assert.equal(advanced.changed, true);
  assert.equal(advanced.world.encounter001.activeEverydayReply, null);
});

test('Scene 014 (A Marca na Xícara) runs lived gestures, organic rotation sync, and contemplative mode via shared engine', () => {
  const base = completeArrivalFromRain(createInitialWorldState());
  const w014 = enterEpisode(base, '014');

  // Cannot choose cup facing before examining the mark
  const prematureChoice = executeSceneAction(w014, '014', 'choose_cup_facing_014', 'intact_toward_self');
  assert.equal(prematureChoice.applied, false);

  // Lived path: examine -> orient intact toward self
  const examined = executeSceneAction(w014, '014', 'examine_mark_014');
  assert.equal(examined.applied, true);
  assert.equal(examined.world.dramaturgia.sceneRuntime.scene014MarkExamined, true);

  const chosen = executeSceneAction(
    examined.world,
    '014',
    'choose_cup_facing_014',
    'intact_toward_self'
  );
  assert.equal(chosen.applied, true);
  assert.equal(chosen.world.dramaturgia.completedEpisodes.includes('014'), true);
  assert.equal(chosen.world.dramaturgia.sceneRuntime.episodeOutcomes['014'], 'realized');
  assert.equal(chosen.world.dramaturgia.sceneRuntime.scene014FacingChoice, 'intact_toward_self');

  // Organic tabletop rotation records finding the intact rim WITHOUT auto-concluding or consuming liquid
  const fillBeforeRotate = examined.world.tableObjects.xicara.fill;
  const rotatedWorld = {
    ...examined.world,
    tableObjects: {
      ...examined.world.tableObjects,
      xicara: { ...examined.world.tableObjects.xicara, angle: 165 },
    },
  };
  const synced = syncScene014FromTable(rotatedWorld);
  assert.ok(synced);
  assert.equal(synced.applied, true);
  assert.equal(synced.world.encounter014.intactRimFound, true);
  assert.equal(synced.world.dramaturgia.completedEpisodes.includes('014'), false);
  assert.equal(synced.world.tableObjects.xicara.fill, fillBeforeRotate);

  // Contemplative path completes 014 as observed with facts preserved
  let cWorld = beginContemplativeScene(w014, '014').world;
  for (let i = 0; i < 6 && cWorld.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    cWorld = advanceContemplativeScene(cWorld).world;
  }
  assert.equal(cWorld.dramaturgia.completedEpisodes.includes('014'), true);
  assert.equal(cWorld.dramaturgia.sceneRuntime.episodeOutcomes['014'], 'observed');
  assert.equal(cWorld.dramaturgia.sceneRuntime.scene014MarkExamined, true);
});

test('Episode implementation status distinguishes playable scenes from literary references without fabricating consequences', () => {
  assert.equal(getEpisodeImplementationStatus('001'), 'playable');
  assert.equal(getEpisodeImplementationStatus('002'), 'playable');
  assert.equal(getEpisodeImplementationStatus('003'), 'playable');
  assert.equal(getEpisodeImplementationStatus('004'), 'playable');
  assert.equal(getEpisodeImplementationStatus('005'), 'playable');
  assert.equal(getEpisodeImplementationStatus('006'), 'playable');
  assert.equal(getEpisodeImplementationStatus('007'), 'playable');
  assert.equal(getEpisodeImplementationStatus('008'), 'playable');
  assert.equal(getEpisodeImplementationStatus('009'), 'playable');
  assert.equal(getEpisodeImplementationStatus('010'), 'playable');
  assert.equal(getEpisodeImplementationStatus('011'), 'playable');
  assert.equal(getEpisodeImplementationStatus('012'), 'playable');
  assert.equal(getEpisodeImplementationStatus('013'), 'playable');
  assert.equal(getEpisodeImplementationStatus('014'), 'playable');
  assert.equal(getEpisodeImplementationStatus('015'), 'playable');
  assert.equal(getEpisodeImplementationStatus('016'), 'playable');
  assert.equal(getEpisodeImplementationStatus('017'), 'playable');
  assert.equal(getEpisodeImplementationStatus('ruptura_1'), 'playable');
  assert.equal(getEpisodeImplementationStatus('ruptura_2'), 'playable');

  assert.equal(getEpisodeImplementationStatus('018'), 'reference_only');
  assert.equal(getEpisodeImplementationStatus('025'), 'reference_only');
  assert.equal(getEpisodeImplementationStatus('035'), 'reference_only');

  const w0 = createInitialWorldState();
  const afterRead = recordReferenceReading(w0, '018');
  assert.equal(afterRead.dramaturgia.sceneRuntime.episodeOutcomes['018'], 'reference_reading');
  assert.equal(afterRead.dramaturgia.completedEpisodes.includes('018'), false);
  assert.equal(afterRead.portal1.tastedBitterCoffee, false);
});
