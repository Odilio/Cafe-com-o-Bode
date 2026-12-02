import assert from 'node:assert/strict';
import test from 'node:test';
import { EPISODES, enterEpisode } from './dramaturgia';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
  moveCupInEncounter001,
  refillCupInEncounter001,
  setEncounter001Framing,
  setGoleDeSilencioNote,
  sipCupInEncounter001,
  touchCupInEncounter001,
} from './encounter001';
import { cloneWorldState, createInitialWorldState, hydrateWorldState } from './storage';
import { WorldState } from './types';

function playThroughTo(
  start: WorldState,
  targetStep: string,
  preferSilence = false
): WorldState {
  let w = start;
  let guard = 0;
  while (w.encounter001.stepId !== targetStep && guard < 30) {
    const view = getEncounter001Step(w);
    const chosen = preferSilence
      ? view.choices.find((c) => c.kind === 'silence') ?? view.choices[0]
      : view.choices.find((c) => c.kind !== 'silence') ?? view.choices[0];
    assert.ok(chosen, `Expected choice at step ${w.encounter001.stepId}`);
    w = advanceEncounter001(w, chosen.id).world;
    guard++;
  }
  assert.equal(w.encounter001.stepId, targetStep, `Should reach ${targetStep}`);
  return w;
}

test('01. Nova campanha inicia na chegada com xícara ainda vazia e sem café servido', () => {
  const initial = createInitialWorldState();
  assert.equal(initial.encounter001.stepId, 'mov1_rua');
  assert.equal(initial.dramaturgia.sceneRuntime.arrivedFromRain, false);
  assert.equal(initial.tableObjects.xicara.fill, 0);
  assert.equal(initial.encounter001.coffeeServedInEncounter, false);

  const opening = getEncounter001Step(initial);
  assert.deepEqual(opening.lines, ['Entrei porque chovia.', 'Não do lado de fora.', 'Dentro.']);
});

test('02. Entrada pela porta sem placa aciona o limiar com transição acústica e sem café ainda servido', () => {
  const initial = createInitialWorldState();
  const entered = enterCafeIntoEncounter001(initial);
  assert.equal(entered.audioCue, 'threshold');
  assert.equal(entered.world.encounter001.stepId, 'mov2_limiar');
  assert.equal(entered.world.dramaturgia.sceneRuntime.arrivedFromRain, true);
  assert.equal(entered.world.tableObjects.xicara.fill, 0);
});

test('03. Regra causal: resposta do Bode sobre o diabo NUNCA aparece antes da pergunta correspondente', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov3_pergunta_diabo');

  assert.equal(w.encounter001.devilQuestionAsked, false);
  const questionStep = getEncounter001Step(w);
  assert.ok(questionStep.lines.some((l) => l.includes('Você é o diabo?')));

  // Guard: attempting to force advance from mov3_resposta_bode without devilQuestionAsked is blocked
  const invalidState: WorldState = {
    ...w,
    encounter001: { ...w.encounter001, stepId: 'mov3_resposta_bode', devilQuestionAsked: false },
  };
  assert.equal(advanceEncounter001(invalidState, 'ouvir_mais').changed, false);

  // Legitimate transition after asking the question
  const afterAnswer = advanceEncounter001(w, 'perguntar_diabo').world;
  assert.equal(afterAnswer.encounter001.devilQuestionAsked, true);
  assert.equal(afterAnswer.encounter001.stepId, 'mov3_resposta_bode');
  const answerStep = getEncounter001Step(afterAnswer);
  assert.ok(
    answerStep.lines.some((l) =>
      l.includes('Sou aquilo que você aprendeu a temer antes de conhecer.')
    )
  );
});

test('04. Troca de enquadramento (incluindo Vista Superior) não reinicia a conversa nem perde o estado', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_mesa_servida');

  const wide = setEncounter001Framing(w, 'plano_amplo').world;
  assert.equal(wide.encounter001.stepId, 'mov4_mesa_servida');
  assert.equal(wide.encounter001.framing, 'plano_amplo');

  const topDown = setEncounter001Framing(wide, 'vista_superior').world;
  assert.equal(topDown.perspective, 'mesa');
  assert.equal(topDown.encounter001.stepId, 'mov4_mesa_servida');

  const backToSeated = setEncounter001Framing(topDown, 'plano_encontro').world;
  assert.equal(backToSeated.perspective, 'sala');
  assert.equal(backToSeated.encounter001.stepId, 'mov4_mesa_servida');
  assert.equal(backToSeated.tableObjects.xicara.fill, w.tableObjects.xicara.fill);
});

test('05. Xícara é real e manipulável no encontro: tocar, beber e arrastar alteram o mesmo tableObjects.xicara', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_mesa_servida');
  assert.ok(w.tableObjects.xicara.fill >= 0.85);

  const touched = touchCupInEncounter001(w);
  assert.equal(touched.audioCue, 'ceramic');
  assert.equal(touched.world.encounter001.cupTouched, true);

  const beforeFill = touched.world.tableObjects.xicara.fill;
  const sipped = sipCupInEncounter001(touched.world);
  assert.equal(sipped.audioCue, 'sip');
  assert.ok(sipped.world.tableObjects.xicara.fill < beforeFill);
  assert.equal(sipped.world.encounter001.sipsTaken, 1);

  const beforeX = sipped.world.tableObjects.xicara.x;
  const moved = moveCupInEncounter001(sipped.world, beforeX + 85, sipped.world.tableObjects.xicara.y + 30);
  assert.equal(moved.audioCue, 'cup_slide');
  assert.notEqual(moved.world.tableObjects.xicara.x, beforeX);
  assert.equal(moved.world.encounter001.cupMovedInEncounter, true);
  // Step stays intact during tactile manipulation
  assert.equal(moved.world.encounter001.stepId, 'mov4_mesa_servida');
});

test('06. Movimento VI preserva integralmente as falas canônicas em unidades curtas', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov6_raizes');
  assert.ok(
    getEncounter001Step(w).lines[0].includes(
      'Arrancar? Você já viu uma árvore arrancar as próprias raízes para ficar mais pura?'
    )
  );

  w = playThroughTo(w, 'mov6_cao_trancado');
  assert.ok(
    getEncounter001Step(w).lines[0].includes(
      'Sua sombra não é lixo. É o cão que você trancou. Agora rosna até para você.'
    )
  );

  w = playThroughTo(w, 'mov6_aceitar_pergunta');
  assert.ok(getEncounter001Step(w).lines[0].includes('Então eu devo aceitar tudo em mim?'));

  w = playThroughTo(w, 'mov6_aceitar_riso');
  assert.ok(
    getEncounter001Step(w).lines[0].includes(
      'Aceitar… Você ainda quer palavra bonita para não descer.'
    )
  );

  w = playThroughTo(w, 'mov6_escutar_trono');
  assert.ok(
    getEncounter001Step(w).lines[0].includes(
      'Escutar não é obedecer. Dar cadeira não é entregar o trono.'
    )
  );
});

test('07. Anti-softlock: café esfriado ou bebido até o fim é renovado organicamente pelo Bode no Movimento VII', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov6_escutar_trono');

  // Drain and cool the cup completely before the steam staircase
  w = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, fill: 0.04, heat: 0.12 },
    },
  };

  const transition = advanceEncounter001(w, 'olhar_xicara_vapor');
  assert.equal(transition.audioCue, 'pour');
  assert.equal(transition.world.encounter001.stepId, 'mov7_vapor_escada');
  assert.equal(transition.world.encounter001.steamStaircaseActive, true);
  assert.ok(transition.world.tableObjects.xicara.fill >= 0.8);
  assert.ok(transition.world.tableObjects.xicara.heat >= 0.9);
  assert.equal(transition.world.encounter001.bodeRefillCount, 1);

  // Manual refill also works cleanly
  const manualRefill = refillCupInEncounter001(transition.world);
  assert.equal(manualRefill.audioCue, 'pour');
  assert.equal(manualRefill.world.encounter001.bodeRefillCount, 2);
});

test('08. Descoberta da porta do porão NÃO encerra a conversa prematuramente e segue para falas finais', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov7_olhar_porta');

  const inspected = inspectCellarDoorInEncounter001(w);
  assert.equal(inspected.world.encounter001.doorDiscovered, true);
  assert.equal(inspected.world.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(inspected.world.narrativeObjects.porta_porao.present, true);
  // Conversation continues into "A luz de verdade não posa de santa lá em cima. Desce."
  assert.equal(inspected.world.encounter001.stepId, 'mov7_luz_desce');
  assert.equal(inspected.world.encounter001.conversationFinished, false);
  assert.ok(
    getEncounter001Step(inspected.world).lines[0].includes(
      'A luz de verdade não posa de santa lá em cima. Desce.'
    )
  );

  // Continues to Movimento VIII where Bode pushes cup closer and gives closing line
  const mov8 = advanceEncounter001(inspected.world, 'continuar_final');
  assert.equal(mov8.audioCue, 'cup_slide');
  assert.equal(mov8.world.encounter001.cupPushedCloser, true);
  assert.ok(
    getEncounter001Step(mov8.world).lines[0].includes(
      'Sem plateia. Sem nojo. Sem pressa de sair limpa.'
    )
  );
});

test('09. Permanência livre após última fala: conclui 001 sem avançar automaticamente para 002', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov8_silencio_livre', false);

  assert.equal(w.encounter001.conversationFinished, true);
  assert.equal(getEncounter001Step(w).isFreeLingering, true);
  assert.ok(w.dramaturgia.completedEpisodes.includes('001'));
  // NEVER auto-advances to 002
  assert.equal(w.dramaturgia.activeEpisodeId, '001');
});

test('10. Percurso contemplativo em silêncio preserva todos os fatos materiais e encerra como observed', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov8_silencio_livre', true);

  assert.equal(w.encounter001.devilQuestionAsked, true);
  assert.equal(w.encounter001.coffeeServedInEncounter, true);
  assert.equal(w.encounter001.steamStaircaseActive, true);
  assert.equal(w.encounter001.doorDiscovered, true);
  assert.equal(w.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'observed');
  assert.equal(w.dramaturgia.activeEpisodeId, '001');
});

test('11. Salvamento, recarga e migração v3 -> v4 preservam exatamente o estado sem duplicar eventos', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov6_cao_trancado');
  w = sipCupInEncounter001(w).world;
  w = setGoleDeSilencioNote(w, 'O cão trancado só precisava ser ouvido.');

  const serialized = JSON.parse(JSON.stringify(w)) as Partial<WorldState>;
  const restored = hydrateWorldState(serialized);

  assert.equal(restored.encounter001.stepId, 'mov6_cao_trancado');
  assert.equal(restored.encounter001.sipsTaken, 1);
  assert.equal(restored.encounter001.goleDeSilencioNote, 'O cão trancado só precisava ser ouvido.');
  assert.equal(
    restored.narrativeObjects.xicara_primeira.history.length,
    w.narrativeObjects.xicara_primeira.history.length
  );

  // Legacy v3 save migration (no encounter001 property)
  const v3Legacy: Partial<WorldState> = { ...serialized };
  delete v3Legacy.encounter001;
  const migrated = hydrateWorldState(v3Legacy);
  assert.equal(migrated.encounter001.stepId, 'mov4_mesa_servida');
  assert.equal(migrated.encounter001.coffeeServedInEncounter, true);
});

test('12. Revisita isolada e catálogo completo das 36 xícaras + 2 Rupturas continuam íntegros', () => {
  assert.equal(EPISODES.length, 38);
  const campaign = playThroughTo(
    enterCafeIntoEncounter001(createInitialWorldState()).world,
    'mov4_mesa_servida'
  );
  const backup = cloneWorldState(campaign);
  const sandbox = enterEpisode(cloneWorldState(campaign), '018');
  assert.equal(sandbox.dramaturgia.activeEpisodeId, '018');
  assert.equal(backup.dramaturgia.activeEpisodeId, '001');
  assert.equal(backup.encounter001.stepId, 'mov4_mesa_servida');
});
