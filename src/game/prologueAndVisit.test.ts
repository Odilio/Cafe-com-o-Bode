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
  setEncounter001Framing,
} from './encounter001';
import {
  advanceEncounter002,
  advanceEncounter003,
  getEncounter002Step,
  getEncounter003Step,
  openJarIn003,
  setActiveMorningFraming,
  toggleClothFilterIn002,
} from './mornings';
import { executeSceneAction } from './scenes';
import { concludeEpisode } from './dramaturgia';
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

function completeMorning002(worldAfter001: WorldState): WorldState {
  let w = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(worldAfter001)));
  for (let i = 0; i < 20 && !w.dramaturgia.completedEpisodes.includes('002'); i++) {
    const step = getEncounter002Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter002(w, step.choices[0].id).world;
  }
  return w;
}

function completeMorning003(worldAfter002: WorldState): WorldState {
  let w = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(worldAfter002)));
  for (let i = 0; i < 25 && !w.dramaturgia.completedEpisodes.includes('003'); i++) {
    const step = getEncounter003Step(w);
    if (step.choices.length === 0) break;
    const preferred =
      step.choices.find((c) => c.id === 'dizer_medo_003') ??
      step.choices.find((c) => c.id === 'observar_medo_quadro_003') ??
      step.choices[0];
    w = advanceEncounter003(w, preferred.id).world;
  }
  return w;
}

test('Prologue preserves authentic verbatim literary passages and exact Portal I inscription with bounded navigation', () => {
  assert.equal(PROLOGUE_MOVEMENTS.length, 6);
  const allPrologueText = PROLOGUE_MOVEMENTS.flatMap((m) => m.lines).join('\n');

  // Required verbatim passages from "Prólogo da Nigredo — O Bode no Deserto"
  assert.ok(allPrologueText.includes('Aquilo que se explica demais perde os cascos.'));
  assert.ok(allPrologueText.includes('Não por ser o mais culpado.'));
  assert.ok(allPrologueText.includes('Mas aqui o Bode não será expulso. Aqui ele volta.'));
  assert.ok(
    allPrologueText.includes(
      'A Nigredo começa aqui. Não como castigo da sombra. Como interrupção do exílio.'
    )
  );
  assert.ok(
    allPrologueText.includes(
      'Há uma diferença profunda entre dar trono ao escuro e oferecer uma cadeira ao que foi banido.'
    )
  );
  assert.ok(
    allPrologueText.includes('O deserto entrou na cafeteria. E o Bode, enfim, não está mais sozinho.')
  );

  // Exact Portal I inscription in Movement 6
  const portalCard = PROLOGUE_MOVEMENTS[5];
  assert.equal(portalCard.id, 'm6_portal_abertura');
  assert.ok(portalCard.lines.includes('Não entre para vencer a sombra.'));
  assert.ok(portalCard.lines.includes('Entre para descobrir de que luz ela foi expulsa.'));

  // Desert-to-rain audio blend and navigation bounds
  assert.equal(PROLOGUE_MOVEMENTS[0].rainBlend, 0);
  assert.equal(PROLOGUE_MOVEMENTS[2].acousticEnv, 'desert');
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

test('Departure and farewell guards prevent bypassing farewell or departing before legitimate closure', () => {
  const initial = enterCafeIntoEncounter001(createInitialWorldState()).world;
  assert.equal(canDepartCurrentVisit(initial), false);
  assert.equal(resolveNextAvailableMorning(initial), null);
  const unchanged = departCurrentVisit(initial);
  assert.equal(unchanged.visit.phase, 'active');
  assert.equal(unchanged.visit.pendingNextEpisodeId, null);

  // Even if completedEpisodes were artificially tampered without lived events, canDepartCurrentVisit rejects
  const tampered: WorldState = {
    ...initial,
    dramaturgia: {
      ...initial.dramaturgia,
      completedEpisodes: ['001'],
    },
  };
  assert.equal(canDepartCurrentVisit(tampered), false);

  // After legitimate completion of 001, departing without completing farewell MUST NOT allow beginNextVisitFromInterval!
  const done001 = completeMorning001();
  const inFarewell = departCurrentVisit(done001);
  assert.equal(inFarewell.visit.phase, 'departed');
  assert.equal(inFarewell.visit.farewellCompleted, false);

  const bypassAttempt = beginNextVisitFromInterval(inFarewell);
  assert.equal(bypassAttempt, inFarewell, 'Cannot advance to 002 while farewellCompleted is false');
  assert.equal(bypassAttempt.dramaturgia.activeEpisodeId, '001');
});

test('Shared visit lifecycle: understated farewell, sensory interval without spoilers, save/reload during lingering and interval, single return', () => {
  const world = completeMorning001();

  assert.ok(world.dramaturgia.completedEpisodes.includes('001'));
  assert.equal(world.visit.phase, 'lingering');
  assert.equal(canDepartCurrentVisit(world), true);
  assert.equal(resolveNextAvailableMorning(world), '002');

  // Save/reload during lingering preserves lingering state cleanly
  const lingeringReloaded = hydrateWorldState(JSON.parse(JSON.stringify(world)));
  assert.equal(lingeringReloaded.visit.phase, 'lingering');
  assert.equal(lingeringReloaded.dramaturgia.activeEpisodeId, '001');

  // Depart -> Farewell
  const farewellState = departCurrentVisit(lingeringReloaded);
  const script12 = getVisitDepartureScript(farewellState);
  assert.ok(script12.bodeFarewellLines.length <= 1, 'Farewell must stay brief and understated');
  assert.equal(script12.continuityTraces.length, 0, 'Interval must not render a summary list of traces');
  const intervalText12 = script12.intervalProse.join(' ').toLowerCase();
  assert.equal(intervalText12.includes('lâmpada'), false, 'Interval must not spoil 002 white lamp');
  assert.equal(intervalText12.includes('claridade excessivamente branca'), false);
  assert.equal(script12.returnButtonLabel, 'Voltar à cafeteria');

  // Player can stay from farewell and return to lingering
  const stayed = returnToSameVisitFromFarewell(farewellState);
  assert.equal(stayed.visit.phase, 'lingering');
  assert.equal(stayed.dramaturgia.activeEpisodeId, '001');

  // Stepping outside completes farewell and enters sensory interval
  const intervalState = completeFarewellToInterval(departCurrentVisit(stayed));
  assert.equal(intervalState.visit.phase, 'departed');
  assert.equal(intervalState.visit.farewellCompleted, true);
  assert.equal(intervalState.visit.pendingNextEpisodeId, '002');

  // Save/reload during interval preserves interval WITHOUT auto-starting 002
  const reloadedInterval = hydrateWorldState(JSON.parse(JSON.stringify(intervalState)));
  assert.equal(reloadedInterval.visit.phase, 'departed');
  assert.equal(reloadedInterval.visit.farewellCompleted, true);
  assert.equal(reloadedInterval.visit.pendingNextEpisodeId, '002');
  assert.equal(reloadedInterval.dramaturgia.activeEpisodeId, '001');

  // Voluntary return starts 002 once and only once, applying authored return opening
  const morning002 = beginNextVisitFromInterval(reloadedInterval);
  assert.equal(morning002.dramaturgia.activeEpisodeId, '002');
  assert.equal(morning002.visit.phase, 'active');
  assert.equal(morning002.encounter002.framing, getAuthoredReturnOpening('002').initialFraming);

  const duplicateReturn = beginNextVisitFromInterval(morning002);
  assert.equal(duplicateReturn, morning002);
});

test('Campaign continuity continues cleanly after 003 into 004 without spoilers in 002->003 interval', () => {
  const done001 = completeMorning001();
  const done002 = completeMorning002(done001);
  assert.ok(done002.dramaturgia.completedEpisodes.includes('002'));
  assert.equal(done002.dramaturgia.sceneRuntime.clothStained, true);

  const interval23 = completeFarewellToInterval(departCurrentVisit(done002));
  assert.equal(interval23.visit.pendingNextEpisodeId, '003');
  const script23 = getVisitDepartureScript(interval23);
  const intervalText23 = script23.intervalProse.join(' ').toLowerCase();
  assert.equal(intervalText23.includes('quadro negro'), false, 'Interval must not spoil 003 chalkboard');
  assert.equal(intervalText23.includes('frascos'), false, 'Interval must not spoil 003 jars');
  assert.equal(script23.continuityTraces.length, 0);

  // Complete 003 legitimately
  const done003 = completeMorning003(done002);
  assert.ok(done003.dramaturgia.completedEpisodes.includes('003'));
  assert.equal(done003.dramaturgia.medoLabeled, true);
  assert.equal(done003.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(canDepartCurrentVisit(done003), true);

  // Campaign MUST NOT stop after 003: resolves 004 and enters 004 cleanly via interval!
  assert.equal(resolveNextAvailableMorning(done003), '004');
  const interval34 = completeFarewellToInterval(departCurrentVisit(done003));
  assert.equal(interval34.visit.pendingNextEpisodeId, '004');
  assert.equal(getVisitDepartureScript(interval34).returnButtonLabel, 'Voltar à cafeteria');

  const morning004 = beginNextVisitFromInterval(interval34);
  assert.equal(morning004.dramaturgia.activeEpisodeId, '004');
  assert.equal(morning004.visit.phase, 'active');
  assert.equal(morning004.dramaturgia.medoLabeled, true);
});

test('Salon contemplation switches framing cleanly without altering active visit or episode state', () => {
  const done001 = completeMorning001();
  const wide001 = setEncounter001Framing(done001, 'plano_amplo').world;
  assert.equal(wide001.encounter001.framing, 'plano_amplo');
  assert.equal(wide001.visit.phase, 'lingering');
  assert.equal(wide001.dramaturgia.activeEpisodeId, '001');

  const backToTable001 = setEncounter001Framing(wide001, 'plano_encontro').world;
  assert.equal(backToTable001.encounter001.framing, 'plano_encontro');
  assert.equal(backToTable001.visit.phase, 'lingering');

  const morning002 = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(done001)));
  const wide002 = setActiveMorningFraming(morning002, 'plano_amplo').world;
  assert.equal(wide002.encounter002.framing, 'plano_amplo');
  assert.equal(wide002.dramaturgia.activeEpisodeId, '002');
  assert.equal(wide002.visit.phase, 'active');

  const back002 = setActiveMorningFraming(wide002, 'plano_encontro').world;
  assert.equal(back002.encounter002.framing, 'plano_encontro');
  assert.equal(back002.dramaturgia.activeEpisodeId, '002');
});

test('003 empty-cup non-leak guard: resisting with an empty cup NEVER fabricates coffee liquid', () => {
  const done002 = completeMorning002(completeMorning001());
  let w003 = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(done002)));
  // Advance to m003_medo_reaparece
  w003 = advanceEncounter003(w003, 'notar_quadro_003').world;
  w003 = advanceEncounter003(w003, 'perguntar_apagar_003').world;
  w003 = advanceEncounter003(w003, 'perguntar_rachadura_003').world;
  w003 = advanceEncounter003(w003, 'abrir_frasco_escuro_003').world;
  assert.equal(w003.encounter003.stepId, 'm003_medo_reaparece');

  // Empty the cup completely before resisting
  const emptyCupWorld: WorldState = {
    ...w003,
    tableObjects: {
      ...w003.tableObjects,
      xicara: { ...w003.tableObjects.xicara, fill: 0 },
    },
  };
  const ringsBefore = emptyCupWorld.coffeeRings.length;
  const resisted = advanceEncounter003(emptyCupWorld, 'resistir_nome_003');
  assert.equal(resisted.changed, true);
  assert.equal(resisted.world.tableObjects.xicara.fill, 0, 'Empty cup must stay at 0 fill');
  assert.equal(resisted.world.encounter003.cupLeaking, false, 'Empty cup must not leak');
  assert.equal(resisted.world.encounter003.leakDropCreated, false);
  assert.equal(resisted.world.coffeeRings.length, ringsBefore, 'Empty cup must not create a coffee ring');
});

test('Direct material interactions NEVER fabricate dialogue steps, and questions vs gestures receive distinct responses', () => {
  const done001 = completeMorning001();
  let w002 = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(done001)));

  // Move to m002_luz_excessiva via spoken choice vs physical action
  const spoken002 = advanceEncounter002(w002, 'olhar_mesa_002').world;
  const gesture002 = advanceEncounter002(w002, 'olhar_cafe_002').world;
  assert.ok(spoken002.encounter002.activeEverydayReply, 'Spoken comment receives verbal reply');
  assert.equal(gesture002.encounter002.activeEverydayReply, null, 'Pure physical gaze keeps quiet observation');

  // Question vs physical spoon rotation at m002_luz_excessiva
  const angleBefore = gesture002.tableObjects.colher.angle;
  const asked002 = advanceEncounter002(gesture002, 'perguntar_mascara_luz_002').world;
  const rotated002 = advanceEncounter002(gesture002, 'girar_colher_002').world;
  assert.equal(asked002.tableObjects.colher.angle, angleBefore, 'Asking a question does not rotate spoon');
  assert.ok(asked002.encounter002.activeEverydayReply, 'Asking a question receives verbal reply');
  assert.notEqual(rotated002.tableObjects.colher.angle, angleBefore, 'Physical gesture rotates spoon');

  // Direct tabletop cloth click at m002_explorar_colher MUST NOT fabricate dialogue step advance!
  assert.equal(asked002.encounter002.stepId, 'm002_explorar_colher');
  const directCloth = toggleClothFilterIn002(asked002, false);
  assert.equal(directCloth.changed, true);
  assert.equal(directCloth.world.encounter002.clothOnLamp, true);
  assert.equal(
    directCloth.world.encounter002.stepId,
    'm002_explorar_colher',
    'Direct cloth touch must not jump dialogue step'
  );

  // 003: Question vs gaze at m003_quadro_palavras, and direct jar touch MUST NOT jump step
  const done002 = completeMorning002(done001);
  let w003 = beginNextVisitFromInterval(completeFarewellToInterval(departCurrentVisit(done002)));
  w003 = advanceEncounter003(w003, 'notar_quadro_003').world;
  const askedErase = advanceEncounter003(w003, 'perguntar_apagar_003').world;
  const gazedBoard = advanceEncounter003(w003, 'olhar_lousa_limpa_003').world;
  assert.ok(askedErase.encounter003.activeEverydayReply, 'Question about erasing gets verbal reply');
  assert.equal(gazedBoard.encounter003.activeEverydayReply, null, 'Gazing at slate stays quiet');

  const atJarStep = advanceEncounter003(askedErase, 'perguntar_rachadura_003').world;
  assert.equal(atJarStep.encounter003.stepId, 'm003_frascos_prateleira');
  const directJar = openJarIn003(atJarStep, 'medo_escuro');
  assert.equal(directJar.changed, true);
  assert.equal(directJar.world.encounter003.medoReappeared, true);
  assert.equal(
    directJar.world.encounter003.stepId,
    'm003_frascos_prateleira',
    'Direct jar uncork must not jump dialogue step'
  );

  // Legacy actions & concludeEpisode cannot short-circuit active 002/003 encounters before lived events
  const premature002 = executeSceneAction(asked002, '002', 'compare_reflections_002');
  assert.equal(premature002.applied, false);
  const premature003 = executeSceneAction(atJarStep, '003', 'label_medo_jar_003');
  assert.equal(premature003.applied, false);
  const fakeConclude003 = concludeEpisode(atJarStep, '003', { outcomeMode: 'realized' });
  assert.equal(fakeConclude003.dramaturgia.completedEpisodes.includes('003'), false);
});
