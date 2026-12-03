import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceEncounter001,
  askEverydayTopicInEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
  requestOrRefillCoffeeInEncounter001,
} from './encounter001';
import { enterDwellingSilence, exitDwellingSilence } from './encounterEngine';
import {
  advanceEncounter002,
  advanceEncounter003,
  advanceEncounter014,
  getEncounter002Step,
  getEncounter003Step,
  getEncounter014Step,
  openJarIn003,
  rotateCupIn014,
  rotateSpoonIn002,
  sipCupIn014,
  toggleClothFilterIn002,
  touchCrackIn003,
} from './mornings';
import {
  advanceCampaignToNextEpisode,
  navigateToPerspective,
  prepareMorningVisitState,
} from './scenes';
import { createInitialWorldState, hydrateWorldState } from './storage';
import { WorldState } from './types';

function completeMorning001(refuseCoffeeFirst = false): WorldState {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  let usedRefusal = false;
  for (let i = 0; i < 30 && !w.dramaturgia.completedEpisodes.includes('001'); i++) {
    const step = getEncounter001Step(w);
    if (step.stepId === 'mov7_olhar_porta' && !w.encounter001.doorDiscovered) {
      w = inspectCellarDoorInEncounter001(w).world;
      continue;
    }
    if (step.choices.length === 0) break;
    if (refuseCoffeeFirst && !usedRefusal && step.choices.some((c) => c.id === 'esperar_cafe')) {
      usedRefusal = true;
      w = advanceEncounter001(w, 'esperar_cafe').world;
      continue;
    }
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  return w;
}

test('001 conclusion enters lingering; perspective switches NEVER auto-advance to 002; explicit departure starts 002 cleanly', () => {
  const w001Done = completeMorning001(true);
  assert.equal(w001Done.dramaturgia.activeEpisodeId, '001');
  assert.equal(w001Done.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(w001Done.visit.phase, 'lingering');
  assert.equal(w001Done.preferences.refusedFirstCoffeeInitially, true);

  // Switching perspectives after concluding 001 MUST NEVER auto-advance to 002!
  const inMesa = navigateToPerspective(w001Done, 'mesa');
  assert.equal(inMesa.dramaturgia.activeEpisodeId, '001');
  assert.equal(inMesa.perspective, 'mesa');

  const inBancada = navigateToPerspective(inMesa, 'bancada');
  assert.equal(inBancada.dramaturgia.activeEpisodeId, '001');

  const backSala = navigateToPerspective(inBancada, 'sala');
  assert.equal(backSala.dramaturgia.activeEpisodeId, '001');

  // Cannot advance if an episode is NOT concluded yet
  const freshSeated = enterCafeIntoEncounter001(createInitialWorldState()).world;
  const blockedAdvance = advanceCampaignToNextEpisode(freshSeated);
  assert.equal(blockedAdvance.dramaturgia.activeEpisodeId, '001');

  // Explicit departure & arrival into Morning 002 preserves preferences & cellar door vestige
  const w002 = advanceCampaignToNextEpisode(backSala);
  assert.equal(w002.dramaturgia.activeEpisodeId, '002');
  assert.equal(w002.perspective, 'sala');
  assert.equal(w002.visit.phase, 'active');
  assert.equal(w002.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(w002.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(w002.encounter002.stepId, 'm002_chegada');

  // Bode gently remembers the player's hesitation/refusal from Morning 001
  const greeting002 = getEncounter002Step(w002).lines.join(' ');
  assert.ok(greeting002.includes('sem perguntar antes'));
});

test('Dwelling silence blocks dialogue, everyday topics, and refills in 001 until exited', () => {
  const seated = enterCafeIntoEncounter001(createInitialWorldState()).world;
  const silent = enterDwellingSilence(seated).world;
  assert.equal(silent.encounter001.isDwellingInSilence, true);

  const firstChoiceId = getEncounter001Step(seated).choices[0].id;
  assert.equal(advanceEncounter001(silent, firstChoiceId).changed, false);
  assert.equal(askEverydayTopicInEncounter001(silent, 'chuva_manha').changed, false);
  assert.equal(requestOrRefillCoffeeInEncounter001(silent).changed, false);

  const resumed = exitDwellingSilence(silent).world;
  assert.equal(resumed.encounter001.isDwellingInSilence, false);
  assert.equal(advanceEncounter001(resumed, firstChoiceId).changed, true);
});

test('Morning 002 (A Máscara da Luz): glare filter NEVER auto-concludes, cloth stain persists, and canonical line closes into lingering', () => {
  const w001Done = completeMorning001(false);
  let w = advanceCampaignToNextEpisode(w001Done);
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  assert.equal(w.dramaturgia.sceneRuntime.scene002GlareActive, true);

  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = rotateSpoonIn002(w, 30).world;
  assert.equal(w.encounter002.spoonObserved, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Filtering the harsh white lamp NEVER auto-concludes 002!
  const filtered = toggleClothFilterIn002(w, false);
  assert.equal(filtered.changed, true);
  w = filtered.world;
  assert.equal(w.encounter002.clothOnLamp, true);
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Explicit comparison brings Bode's canonical line
  w = advanceEncounter002(w, 'observar_contraste_002').world;
  const compStep = getEncounter002Step(w);
  assert.ok(compStep.lines.some((line) => line.includes('Máscara também brilha quando está bem polida.')));
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Closing returns stained cloth to table & enters lingering without jumping to 003
  w = advanceEncounter002(w, 'devolver_pano_mesa_002').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), true);
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  assert.equal(w.encounter002.stepId, 'm002_silencio_livre');
  assert.equal(w.encounter002.clothReturnedToTable, true);
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(w.visit.phase, 'lingering');

  // Switching to Mesa Viva during lingering does NOT advance to 003
  assert.equal(navigateToPerspective(w, 'mesa').dramaturgia.activeEpisodeId, '002');
});

test('Morning 003 (O Nome no Escuro): chalkboard Medo, unlabeled jars, authorial hesitation leak, Bode label, and sharper door', () => {
  const w001Done = completeMorning001(false);
  let w002 = advanceCampaignToNextEpisode(w001Done);
  w002 = advanceEncounter002(w002, 'olhar_mesa_002').world;
  w002 = advanceEncounter002(w002, 'girar_colher_002').world;
  w002 = advanceEncounter002(w002, 'erguer_pano_002').world;
  w002 = advanceEncounter002(w002, 'observar_contraste_002').world;
  w002 = advanceEncounter002(w002, 'devolver_pano_mesa_002').world;

  let w = advanceCampaignToNextEpisode(w002);
  assert.equal(w.dramaturgia.activeEpisodeId, '003');
  assert.equal(w.perspective, 'sala');
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true); // Vestige from 002 preserved!
  assert.equal(w.encounter003.cupLeaking, false);

  w = advanceEncounter003(w, 'notar_quadro_003').world;
  w = advanceEncounter003(w, 'apagar_quadro_003').world;
  assert.equal(w.encounter003.chalkWord, 'Medo');
  assert.equal(w.encounter003.medoReappeared, true);

  w = advanceEncounter003(w, 'examinar_frascos_003').world;
  w = openJarIn003(w, 'medo_escuro').world;
  assert.equal(w.encounter003.openedJars.includes('medo_escuro'), true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), false);

  // Authorial hesitation triggers visual crack leak (never psychological player evaluation)
  w = advanceEncounter003(w, 'resistir_nome_003').world;
  assert.equal(w.encounter003.cupLeaking, true);

  w = touchCrackIn003(w).world;
  assert.equal(w.encounter003.crackTouched, true);
  assert.equal(w.encounter003.stepId, 'm003_rotulo_medo');

  const labelBeat = getEncounter003Step(w);
  assert.ok(
    labelBeat.lines.some((line) =>
      line.includes('Então alguma coisa em você vai parar de usar máscara para ser ouvida.')
    )
  );

  // Fixing label & returning jar to shelf concludes 003 into lingering and sharpens cellar door
  w = advanceEncounter003(w, 'fixar_frasco_prateleira_003').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(w.dramaturgia.medoLabeled, true);
  assert.equal(w.encounter003.jarPlacedOnShelf, true);
  assert.equal(w.encounter003.stepId, 'm003_silencio_livre');
  assert.equal(w.visit.phase, 'lingering');
  assert.ok(w.narrativeObjects.porta_porao.properties.includes('nitida_003'));
});

test('Isolated 014 (A Marca na Xícara): free rotation NEVER auto-concludes or lowers coffee; decision precedes explicit sip', () => {
  const base = createInitialWorldState();
  let w = prepareMorningVisitState(base, '014');
  const initialFill = w.tableObjects.xicara.fill;
  assert.ok(initialFill >= 0.8);

  // Enter examination beat
  w = advanceEncounter014(w, 'iniciar_exame_014').world;
  assert.equal(w.encounter014.stepId, 'm014_examinar_porcelana');

  // Premature sip before deciding MUST be rejected without consuming liquid
  const earlySip = sipCupIn014(w);
  assert.equal(earlySip.changed, false);
  assert.equal(earlySip.world.tableObjects.xicara.fill, initialFill);

  // Rotate freely past 180 degrees to find intact rim — MUST NEVER auto-conclude or consume coffee!
  for (let i = 0; i < 6; i++) {
    w = rotateCupIn014(w, 32).world;
  }
  assert.equal(w.encounter014.markExamined, true);
  assert.equal(w.encounter014.intactRimFound, true);
  assert.equal(w.encounter014.orientationDecision, 'none');
  assert.equal(w.dramaturgia.completedEpisodes.includes('014'), false);
  assert.equal(w.tableObjects.xicara.fill, initialFill);

  // Move to explicit decision beat and choose intact rim — STILL does NOT consume liquid!
  w = advanceEncounter014(w, 'passar_decisao_014').world;
  w = advanceEncounter014(w, 'decidir_borda_intacta_014').world;
  assert.equal(w.encounter014.orientationDecision, 'intact_rim');
  assert.equal(w.encounter014.stepId, 'm014_gesto_beber');
  assert.equal(w.dramaturgia.completedEpisodes.includes('014'), false);
  assert.equal(w.tableObjects.xicara.fill, initialFill);

  // ONLY the explicit drinking gesture lowers coffee fill and closes with canonical line
  const sipped = sipCupIn014(w);
  assert.equal(sipped.changed, true);
  w = sipped.world;
  assert.ok(w.tableObjects.xicara.fill < initialFill);
  assert.equal(w.encounter014.sipTakenIn014, true);
  assert.equal(w.encounter014.stepId, 'm014_fechamento');
  assert.equal(w.dramaturgia.completedEpisodes.includes('014'), true);

  const closureBeat = getEncounter014Step(w);
  assert.ok(closureBeat.lines.some((line) => line.includes('A cicatriz tem memória. Não tem coroa.')));
});

test('Hydration preserves morning state and repeated actions produce ZERO duplicate history entries', () => {
  const w001Done = completeMorning001(true);
  let w002 = advanceCampaignToNextEpisode(w001Done);
  w002 = rotateSpoonIn002(w002, 25).world;
  w002 = rotateSpoonIn002(w002, 25).world;
  w002 = toggleClothFilterIn002(w002, false).world;
  w002 = toggleClothFilterIn002(w002, false).world;
  w002 = toggleClothFilterIn002(w002, false).world;

  // Check zero duplicate history texts on colher_prata and pano_bordo
  const spoonHistory = w002.narrativeObjects.colher_prata.history.map(
    (h) => `${h.episodeId}:${h.event}`
  );
  assert.equal(spoonHistory.length, new Set(spoonHistory).size);
  const clothHistory = w002.narrativeObjects.pano_bordo.history.map(
    (h) => `${h.episodeId}:${h.event}`
  );
  assert.equal(clothHistory.length, new Set(clothHistory).size);

  // Round-trip save hydration preserves preferences, visit phase, and encounter002 state
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(w002)));
  assert.equal(hydrated.dramaturgia.activeEpisodeId, '002');
  assert.equal(hydrated.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(hydrated.encounter002.spoonRotationCount, 2);
  assert.equal(hydrated.dramaturgia.sceneRuntime.clothStained, true);
});

test('Continuidade conversacional: manipular objetos na mesa (002/003) integra-se organicamente à conversa sem trocar de modo', () => {
  let w002 = advanceCampaignToNextEpisode(completeMorning001());
  assert.equal(w002.dramaturgia.activeEpisodeId, '002');
  assert.equal(w002.perspective, 'sala');

  // Rotating silver spoon directly on the shared oak table integrates into conversation organically without mode switch
  w002 = rotateSpoonIn002(w002, 32).world;
  assert.equal(w002.perspective, 'sala');
  assert.equal(w002.encounter002.stepId, 'm002_explorar_colher');
  assert.equal(w002.encounter002.spoonObserved, true);
  assert.ok(getEncounter002Step(w002).lines.length > 0);

  w002 = toggleClothFilterIn002(w002, false).world;
  assert.equal(w002.perspective, 'sala');
  assert.equal(w002.encounter002.clothOnLamp, true);
  assert.equal(w002.encounter002.conversationFinished, false);
  assert.ok(getEncounter002Step(w002).lines.length > 0);
});

