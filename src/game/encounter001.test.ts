import assert from 'node:assert/strict';
import test from 'node:test';
import { EPISODES, enterEpisode } from './dramaturgia';
import {
  advanceEncounter001,
  applyBodeIdleCycle,
  enterCafeIntoEncounter001,
  enterDwellingSilence,
  exitDwellingSilence,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
  moveCupInEncounter001,
  refillCupInEncounter001,
  resetEncounter001ForSandbox,
  setEncounter001Framing,
  setGoleDeSilencioNote,
  sipCupInEncounter001,
  touchCupInEncounter001,
} from './encounter001';
import { stepEncounterWorldTime, transferCoffeeFromKettleToCup } from './encounterEngine';
import { cloneWorldState, createInitialWorldState, hydrateWorldState } from './storage';
import { WorldState } from './types';

function playThroughTo(
  start: WorldState,
  targetStep: string,
  preferredChoices: Record<string, string> = {}
): WorldState {
  let w = start;
  let guard = 0;
  while (w.encounter001.stepId !== targetStep && guard < 40) {
    const view = getEncounter001Step(w);
    const preferredId = preferredChoices[w.encounter001.stepId];
    const chosen = preferredId
      ? view.choices.find((c) => c.id === preferredId)
      : view.choices[0];
    assert.ok(chosen, `Expected valid choice at step ${w.encounter001.stepId}`);
    const res = advanceEncounter001(w, chosen.id);
    assert.equal(res.changed, true, `Choice ${chosen.id} should advance ${w.encounter001.stepId}`);
    w = res.world;
    guard++;
  }
  assert.equal(w.encounter001.stepId, targetStep, `Should reach ${targetStep}`);
  return w;
}

test('01. Nova campanha inicia na chegada sob chuva matinal com xícara vazia e sem café servido', () => {
  const initial = createInitialWorldState();
  assert.equal(initial.encounter001.stepId, 'mov1_rua');
  assert.equal(initial.dramaturgia.sceneRuntime.arrivedFromRain, false);
  assert.equal(initial.tableObjects.xicara.fill, 0);
  assert.equal(initial.encounter001.coffeeServedInEncounter, false);
  assert.equal(initial.encounter001.coffeeOfferStatus, 'unoffered');

  const opening = getEncounter001Step(initial);
  assert.deepEqual(opening.lines, ['Entrei porque chovia.', 'Não do lado de fora.', 'Dentro.']);
});

test('02. Escolha inválida (choiceId inexistente) NUNCA avança o encontro', () => {
  const w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  const bad1 = advanceEncounter001(w, 'escolha_inexistente_qualquer');
  assert.equal(bad1.changed, false);
  assert.equal(bad1.rejected, true);
  assert.equal(bad1.world.encounter001.stepId, 'mov2_limiar');

  const bad2 = advanceEncounter001(w, '');
  assert.equal(bad2.changed, false);
  assert.equal(bad2.rejected, true);

  const badWrongStep = advanceEncounter001(w, 'aceitar_cafe');
  assert.equal(badWrongStep.changed, false);
  assert.equal(badWrongStep.rejected, true);
  assert.equal(badWrongStep.world.encounter001.stepId, 'mov2_limiar');
});

test('03. Permanecer em silêncio verdadeiro NÃO avança diálogo, NÃO inventa falas e permite vida calma do Bode', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov3_resposta_bode');
  const beatBefore = getEncounter001Step(w);

  const silent = enterDwellingSilence(w);
  assert.equal(silent.changed, true);
  assert.equal(silent.world.encounter001.isDwellingInSilence, true);
  assert.equal(silent.world.encounter001.stepId, 'mov3_resposta_bode');

  const idle1 = applyBodeIdleCycle(silent.world);
  const idle2 = applyBodeIdleCycle(idle1.world);
  assert.equal(idle1.world.encounter001.stepId, 'mov3_resposta_bode');
  assert.equal(idle2.world.encounter001.stepId, 'mov3_resposta_bode');
  assert.notEqual(idle1.world.encounter001.bodeIdleBehavior, idle2.world.encounter001.bodeIdleBehavior);

  const resumed = exitDwellingSilence(idle2.world);
  assert.equal(resumed.world.encounter001.isDwellingInSilence, false);
  assert.equal(resumed.world.encounter001.stepId, 'mov3_resposta_bode');
  assert.deepEqual(getEncounter001Step(resumed.world).lines, beatBefore.lines);
});

test('04. Perguntas diferentes geram respostas genuinamente distintas do Bode (Movimentos III e VI)', () => {
  const start = enterCafeIntoEncounter001(createInitialWorldState()).world;
  const atAnswer = playThroughTo(start, 'mov3_resposta_bode');

  const branchA = advanceEncounter001(atAnswer, 'retrucar_enigma').world;
  const branchB = advanceEncounter001(atAnswer, 'perguntar_lugar').world;

  assert.equal(branchA.encounter001.stepId, 'mov3_retruca_enigma');
  assert.equal(branchB.encounter001.stepId, 'mov3_pergunta_lugar');
  assert.notDeepEqual(getEncounter001Step(branchA).lines, getEncounter001Step(branchB).lines);
  assert.ok(getEncounter001Step(branchA).lines[0].includes('rótulo fácil'));
  assert.ok(getEncounter001Step(branchB).lines[0].includes('cafeteria sem placa'));

  const atDog = playThroughTo(branchA, 'mov6_cao_trancado');
  const resisted = advanceEncounter001(atDog, 'resistir_sombra').world;
  assert.equal(resisted.encounter001.stepId, 'mov6_resistencia_sombra');
  assert.ok(getEncounter001Step(resisted).lines[0].includes('Trancar no escuro'));
});

test('05. Oferecer café NÃO implica aceitação: perguntar sobre o café ou esperar mantém xícara VAZIA', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_oferta_cafe');
  assert.equal(w.tableObjects.xicara.fill, 0);
  assert.equal(w.encounter001.coffeeServedInEncounter, false);

  const asked = advanceEncounter001(w, 'perguntar_que_cafe').world;
  assert.equal(asked.encounter001.stepId, 'mov4_que_cafe');
  assert.equal(asked.tableObjects.xicara.fill, 0);
  assert.equal(asked.encounter001.coffeeServedInEncounter, false);
  assert.ok(getEncounter001Step(asked).lines[0].includes('Água, grão escuro e tempo'));

  const waiting = advanceEncounter001(asked, 'esperar_cafe').world;
  assert.equal(waiting.encounter001.stepId, 'mov4_aguardar_cafe');
  assert.equal(waiting.encounter001.coffeeOfferStatus, 'waiting');
  assert.equal(waiting.tableObjects.xicara.fill, 0);
  assert.equal(waiting.encounter001.coffeeServedInEncounter, false);
});

test('06. Conservação estrita de líquido entre bule e xícara e preparo explícito quando o bule esvazia', () => {
  const initial = createInitialWorldState();
  const partialObjs = {
    ...initial.tableObjects,
    bule: { ...initial.tableObjects.bule, fill: 0.35, heat: 0.94 },
    xicara: { ...initial.tableObjects.xicara, fill: 0, heat: 0.2 },
  };
  const totalBefore = Number((partialObjs.bule.fill + partialObjs.xicara.fill).toFixed(2));
  const transfer = transferCoffeeFromKettleToCup(partialObjs, 0.88);
  const totalAfter = Number(
    (transfer.objects.bule.fill + transfer.objects.xicara.fill).toFixed(2)
  );
  assert.equal(transfer.transferred, 0.35);
  assert.equal(transfer.objects.xicara.fill, 0.35);
  assert.equal(transfer.objects.bule.fill, 0);
  assert.equal(totalAfter, totalBefore);

  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_oferta_cafe');
  w = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      bule: { ...w.tableObjects.bule, fill: 0.04 },
    },
  };
  const brewed = advanceEncounter001(w, 'aceitar_cafe');
  assert.equal(brewed.audioCue, 'kettle_brew');
  assert.ok(brewed.world.tableObjects.xicara.fill >= 0.85);
});

test('07. Beber café altera nível real do líquido, anima gesto e sincroniza tableObjects.xicara', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_mesa_servida');
  const startFill = w.tableObjects.xicara.fill;
  assert.ok(startFill >= 0.85);

  const touched = touchCupInEncounter001(w);
  assert.equal(touched.audioCue, 'ceramic');

  const sip1 = sipCupInEncounter001(touched.world);
  assert.equal(sip1.audioCue, 'sip');
  assert.equal(sip1.world.encounter001.sipsTaken, 1);
  assert.equal(sip1.world.encounter001.sipAnimationNonce, 1);
  assert.ok(sip1.world.tableObjects.xicara.fill < startFill);

  const beforeX = sip1.world.tableObjects.xicara.x;
  const moved = moveCupInEncounter001(sip1.world, beforeX + 85, sip1.world.tableObjects.xicara.y + 25);
  assert.equal(moved.audioCue, 'cup_slide');
  assert.notEqual(moved.world.tableObjects.xicara.x, beforeX);
  assert.equal(moved.world.encounter001.stepId, 'mov4_mesa_servida');
});

test('08. Tempo compartilhado evolui temperatura do café de modo coerente entre encontro e Mesa Viva', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_mesa_servida');
  const initialHeat = w.tableObjects.xicara.heat;

  const cooledFrontal = stepEncounterWorldTime(w, 40, 0);
  assert.ok(cooledFrontal.tableObjects.xicara.heat < initialHeat);

  const inMesa = setEncounter001Framing(cooledFrontal, 'vista_superior').world;
  const cooledMesa = stepEncounterWorldTime(inMesa, 40, 0);
  assert.ok(cooledMesa.tableObjects.xicara.heat < cooledFrontal.tableObjects.xicara.heat);

  const pausedStep = stepEncounterWorldTime(cooledMesa, 0, 0);
  assert.equal(pausedStep.tableObjects.xicara.heat, cooledMesa.tableObjects.xicara.heat);
});

test('09. Troca de câmera e enquadramento (incluindo Vista Superior) preserva conversa e estado', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov4_mesa_servida');

  const wide = setEncounter001Framing(w, 'plano_amplo').world;
  const detail = setEncounter001Framing(wide, 'plano_detalhe').world;
  const topDown = setEncounter001Framing(detail, 'vista_superior').world;
  assert.equal(topDown.perspective, 'mesa');
  assert.equal(topDown.encounter001.stepId, 'mov4_mesa_servida');

  const back = setEncounter001Framing(topDown, 'plano_encontro').world;
  assert.equal(back.perspective, 'sala');
  assert.equal(back.encounter001.stepId, 'mov4_mesa_servida');
  assert.equal(back.tableObjects.xicara.fill, w.tableObjects.xicara.fill);
});

test('10. Regra causal: resposta do Bode nunca precede a pergunta sobre o diabo e prenúncio do vapor ocorre no Mov. III', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = advanceEncounter001(w, 'aproximar_mesa').world;
  assert.equal(w.encounter001.stepId, 'mov3_contato_preparo');
  assert.equal(w.encounter001.earlySteamForeshadowed, true);
  assert.equal(getEncounter001Step(w).steamForeshadowPulse, true);

  w = advanceEncounter001(w, 'sentar_diante').world;
  assert.equal(w.encounter001.stepId, 'mov3_pergunta_diabo');
  assert.equal(w.encounter001.devilQuestionAsked, false);

  const illegalState: WorldState = {
    ...w,
    encounter001: { ...w.encounter001, stepId: 'mov3_resposta_bode', devilQuestionAsked: false },
  };
  assert.equal(advanceEncounter001(illegalState, 'retrucar_enigma').changed, false);

  const legitimate = advanceEncounter001(w, 'perguntar_diabo').world;
  assert.equal(legitimate.encounter001.devilQuestionAsked, true);
  assert.ok(
    getEncounter001Step(legitimate).lines[0].includes(
      'Sou aquilo que você aprendeu a temer antes de conhecer.'
    )
  );
});

test('11. Anti-softlock sem violar escolha: recusar café mantém xícara vazia e vapor sobe da xícara do Bode no Mov. VII', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov8_silencio_livre', {
    mov4_oferta_cafe: 'esperar_cafe',
    mov4_aguardar_cafe: 'seguir_sem_cafe',
  });

  assert.equal(w.encounter001.coffeeServedInEncounter, false);
  assert.equal(w.tableObjects.xicara.fill, 0);
  assert.equal(w.encounter001.steamStaircaseActive, true);
  assert.equal(w.encounter001.steamSource, 'bode_cup');
  assert.equal(w.dramaturgia.sceneRuntime.scene001FirstCoffeeServed, false);
  assert.equal(w.encounter001.conversationFinished, true);
  assert.equal(w.dramaturgia.activeEpisodeId, '001');
});

test('12. Descoberta da porta estreita entreaberta NÃO encerra a conversa prematuramente e mantém falas canônicas', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov7_olhar_porta');

  const inspected = inspectCellarDoorInEncounter001(w);
  assert.equal(inspected.world.encounter001.doorDiscovered, true);
  assert.equal(inspected.world.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(inspected.world.encounter001.stepId, 'mov7_luz_desce');
  assert.equal(inspected.world.encounter001.conversationFinished, false);
  assert.ok(
    getEncounter001Step(inspected.world).lines[0].includes(
      'A luz de verdade não posa de santa lá em cima. Desce.'
    )
  );

  const mov8 = advanceEncounter001(inspected.world, 'continuar_final');
  assert.equal(mov8.audioCue, 'cup_slide');
  assert.ok(
    getEncounter001Step(mov8.world).lines[0].includes(
      'Sem plateia. Sem nojo. Sem pressa de lavar o que viu.'
    )
  );

  const finished = advanceEncounter001(mov8.world, 'ficar_a_mesa').world;
  assert.equal(finished.encounter001.stepId, 'mov8_silencio_livre');
  assert.equal(finished.encounter001.conversationFinished, true);
  assert.ok(finished.dramaturgia.completedEpisodes.includes('001'));
  assert.equal(finished.dramaturgia.activeEpisodeId, '001');
});

test('13. Salvamento, recarga e migração (v3 e v4 anterior) preservam estado sem duplicar histórico', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov6_cao_trancado');
  w = sipCupInEncounter001(w).world;
  w = setGoleDeSilencioNote(w, 'Dar cadeira não é entregar o trono.');

  const serialized = JSON.parse(JSON.stringify(w)) as Partial<WorldState>;
  const restored = hydrateWorldState(serialized);

  assert.equal(restored.encounter001.stepId, 'mov6_cao_trancado');
  assert.equal(restored.encounter001.sipsTaken, 1);
  assert.equal(restored.encounter001.goleDeSilencioNote, 'Dar cadeira não é entregar o trono.');
  assert.equal(
    restored.narrativeObjects.xicara_primeira.history.length,
    w.narrativeObjects.xicara_primeira.history.length
  );

  const legacyV4 = JSON.parse(JSON.stringify(serialized)) as Record<string, unknown>;
  (legacyV4.encounter001 as Record<string, unknown>).bodePose = 'escutando';
  (legacyV4.encounter001 as Record<string, unknown>).stepId = 'mov4_mesa_oferece';
  const migratedV4 = hydrateWorldState(legacyV4 as Partial<WorldState>);
  assert.equal(migratedV4.encounter001.bodePose, 'escuta');
  assert.equal(migratedV4.encounter001.stepId, 'mov4_oferta_cafe');
});

test('14. Revisita isolada da Xícara 001 reinicia do começo sem corromper a campanha salva', () => {
  let campaign = enterCafeIntoEncounter001(createInitialWorldState()).world;
  campaign = playThroughTo(campaign, 'mov8_silencio_livre');
  const backup = cloneWorldState(campaign);

  const sandbox001 = resetEncounter001ForSandbox(cloneWorldState(campaign));
  assert.equal(sandbox001.encounter001.stepId, 'mov2_limiar');
  assert.equal(sandbox001.tableObjects.xicara.fill, 0);
  assert.equal(sandbox001.encounter001.coffeeServedInEncounter, false);
  assert.equal(sandbox001.encounter001.doorDiscovered, false);
  assert.equal(sandbox001.encounter001.conversationFinished, false);

  assert.equal(backup.encounter001.stepId, 'mov8_silencio_livre');
  assert.equal(backup.encounter001.conversationFinished, true);
  assert.equal(backup.encounter001.doorDiscovered, true);
});

test('15. Pedir café tardiamente (após aguardar ou esvaziar) serve corretamente com conservação', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = playThroughTo(w, 'mov5_pergunta_humana_1', {
    mov4_oferta_cafe: 'esperar_cafe',
    mov4_aguardar_cafe: 'seguir_sem_cafe',
  });
  assert.equal(w.tableObjects.xicara.fill, 0);
  assert.equal(getEncounter001Step(w).canAskForCoffee, true);

  const buleBefore = w.tableObjects.bule.fill;
  const requested = refillCupInEncounter001(w);
  assert.equal(requested.changed, true);
  assert.equal(requested.world.encounter001.coffeeServedInEncounter, true);
  assert.ok(requested.world.tableObjects.xicara.fill > 0.7);
  assert.ok(requested.world.tableObjects.bule.fill < buleBefore);
});

test('16. Catálogo completo das 36 xícaras + 2 Rupturas e salto sandbox para outros portais permanecem íntegros', () => {
  assert.equal(EPISODES.length, 38);
  const campaign = createInitialWorldState();
  const sandbox = enterEpisode(cloneWorldState(campaign), '018');
  assert.equal(sandbox.dramaturgia.activeEpisodeId, '018');
  assert.equal(campaign.dramaturgia.activeEpisodeId, '001');
});

test('17. Estabelecimento espacial em plano amplo na chegada e transição fluida para a mesa (plano_encontro)', () => {
  const initial = createInitialWorldState();
  const entered = enterCafeIntoEncounter001(initial).world;
  assert.equal(entered.encounter001.stepId, 'mov2_limiar');
  assert.equal(entered.encounter001.framing, 'plano_amplo');

  const firstChoice = getEncounter001Step(entered).choices[0].id;
  const seated = advanceEncounter001(entered, firstChoice).world;
  assert.equal(seated.encounter001.framing, 'plano_encontro');
});

test('18. Atuação do Bode: ciclo de repouso não interrompe poses dramáticas durante a conversa ativa', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  assert.equal(w.encounter001.bodePose, 'servir_cafe');
  assert.equal(w.encounter001.isDwellingInSilence, false);
  assert.equal(w.encounter001.conversationFinished, false);

  // During active dialogue beat, idle cycle MUST NOT override active pose
  const duringActive = applyBodeIdleCycle(w);
  assert.equal(duringActive.changed, false);
  assert.equal(duringActive.world.encounter001.bodeIdleBehavior, null);

  // In true silence, calm idle cycle is allowed
  const silent = enterDwellingSilence(w).world;
  const duringSilence = applyBodeIdleCycle(silent);
  assert.equal(duringSilence.changed, true);
  assert.ok(duringSilence.world.encounter001.bodeIdleBehavior !== null);
});

