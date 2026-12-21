import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSETS, BODE_ART_INTEGRATION_SLOTS, PROVISIONAL_ART_ASSETS } from './assets';
import {
  advancePrologueCursor,
  getPrologueMovement,
  isFinalPrologueMovement,
  nextPrologueIndex,
  prevPrologueIndex,
  PROLOGUE_MOVEMENTS,
  retreatPrologueCursor,
} from './prologue';
import {
  computePrologueAutoHoldMs,
  computePrologueEntranceZoom,
  computePrologueLayerTransforms,
  computePrologueShotCamera,
  computePrologueSubjectMotion,
  computePrologueWindGust,
  getAllPrologueAssetUrls,
  getPrologueFragmentPlate,
  getPrologueMovementAssetUrls,
  getPrologueMovementStaging,
  PROLOGUE_DESERT_STEP_SEC,
  PROLOGUE_ENTRANCE_APPROACH_SEC,
  PROLOGUE_FRAGMENT_PLATES,
  PROLOGUE_SHOT_CHOREOGRAPHY,
  projectPaintingPointToStage,
  PROLOGUE_MOVEMENT_STAGING,
  PROLOGUE_TRANSITION_TIMING,
  resolvePrologueEffectiveStaging,
} from './prologueStaging';
import { cafeAudio } from './audio';
import {
  beginNextVisitFromInterval,
  canDepartCurrentVisit,
  completeFarewellToInterval,
  createIsolatedRevisitSession,
  departCurrentVisit,
  enterHomeReflection,
  exitIsolatedRevisitSession,
  getAuthoredReturnOpening,
  getEpisodeStagingProfile,
  getVisitDepartureScript,
  resolveNextAvailableMorning,
  returnToSameVisitFromFarewell,
  routeCompanionAdvance,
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
  advanceChalkboardEraseIn003,
  advanceEncounter002,
  advanceEncounter003,
  getEncounter002Step,
  getEncounter003Step,
  openJarIn003,
  setActiveMorningFraming,
  toggleClothFilterIn002,
  touchCrackIn003,
} from './mornings';
import {
  advanceContemplativeScene,
  beginContemplativeScene,
  cancelContemplativeScene,
  executeSceneAction,
  getContemplativeBeats,
  isUnifiedContemplativeEpisode,
} from './scenes';
import {
  applyEpisodeAction,
  concludeEpisode,
  getEpisodeParticipationContext,
  NIGREDO_CAMPAIGN_SCOPE,
  recordReferenceReading,
} from './dramaturgia';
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
  let w = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(worldAfter001)))
  );
  for (let i = 0; i < 20 && !w.dramaturgia.completedEpisodes.includes('002'); i++) {
    const step = getEncounter002Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter002(w, step.choices[0].id).world;
  }
  return w;
}

function completeMorning003(worldAfter002: WorldState): WorldState {
  let w = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(worldAfter002)))
  );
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

test('Prologue preserves authentic verbatim literary passages, fragment cursor navigation, provisional slots (no Small Chair), and exact Portal I inscription', () => {
  assert.equal(PROLOGUE_MOVEMENTS.length, 6);
  const allPrologueText = PROLOGUE_MOVEMENTS.flatMap((m) => m.lines).join(' ');

  // Required verbatim passages from §4 / "Prólogo da Nigredo — O Bode no Deserto"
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
  assert.ok(allPrologueText.includes('Antes da primeira xícara, é preciso falar do Bode.'));
  assert.ok(allPrologueText.includes('O Bode é o animal que voltou do exílio.'));
  assert.ok(allPrologueText.includes('A xícara está servida.'));

  // Exact Portal I inscription in Movement 6
  const portalCard = PROLOGUE_MOVEMENTS[5];
  assert.equal(portalCard.id, 'm6_portal_abertura');
  assert.equal(portalCard.chapterLabel, 'Nigredo — A Descida ao Porão');
  assert.equal(portalCard.portalLabel, 'Portal I — Luz e Sombra');
  assert.ok(portalCard.lines.includes('Não entre para vencer a sombra.'));
  assert.ok(portalCard.lines.includes('Entre para descobrir de que luz ela foi expulsa.'));

  // Movement V uses adult hospitality slot (NEVER cadeira_pequena)
  assert.equal(PROLOGUE_MOVEMENTS[4].plateAssetSrc, ASSETS.prologoMesaCadeiraAdulta);
  assert.equal('prologoMesaCadeiraAdulta' in ASSETS, true);
  assert.ok(PROVISIONAL_ART_ASSETS.some((a) => a.slotKey === 'prologoMesaCadeiraAdulta'));

  // Fragment cursor navigation advances through all fragments cleanly with zero dead-ends
  let cursor = { movementIndex: 0, fragmentIndex: 0 };
  let steps = 0;
  let reachedEnd = false;
  while (steps < 40) {
    const next = advancePrologueCursor(cursor);
    steps += 1;
    if (next.completed) {
      reachedEnd = true;
      break;
    }
    cursor = next.cursor;
  }
  assert.equal(reachedEnd, true);
  assert.ok(steps >= 10, 'Multiple readable fragments across the 6 movements');
  const retreated = retreatPrologueCursor({ movementIndex: 0, fragmentIndex: 0 });
  assert.deepEqual(retreated, { movementIndex: 0, fragmentIndex: 0 });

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

  // Voluntary return from home reflection starts 002 once and only once, applying authored return opening
  const home001 = enterHomeReflection(reloadedInterval);
  const morning002 = beginNextVisitFromInterval(home001);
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

  const morning004 = beginNextVisitFromInterval(enterHomeReflection(interval34));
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

  const morning002 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done001)))
  );
  const wide002 = setActiveMorningFraming(morning002, 'plano_amplo').world;
  assert.equal(wide002.encounter002.framing, 'plano_amplo');
  assert.equal(wide002.dramaturgia.activeEpisodeId, '002');
  assert.equal(wide002.visit.phase, 'active');

  const back002 = setActiveMorningFraming(wide002, 'plano_encontro').world;
  assert.equal(back002.encounter002.framing, 'plano_encontro');
  assert.equal(back002.dramaturgia.activeEpisodeId, '002');
});

test('003 liquid conservation & idempotency across ALL 8 fill levels (0, 0.001, 0.05, 0.051, 0.055, 0.06, 0.08, 1.0)', () => {
  const done002 = completeMorning002(completeMorning001());
  let w003 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );
  // Advance to m003_medo_reaparece through written -> erased -> reappeared
  w003 = advanceEncounter003(w003, 'notar_quadro_003').world;
  w003 = advanceEncounter003(w003, 'apagar_quadro_003').world;
  w003 = advanceEncounter003(w003, 'perguntar_apagar_003').world;
  w003 = advanceEncounter003(w003, 'perguntar_rachadura_003').world;
  w003 = advanceEncounter003(w003, 'abrir_frasco_escuro_003').world;
  assert.equal(w003.encounter003.stepId, 'm003_medo_reaparece');

  // Verify single authorial resistance choice (no duplicate hesitar_nome_003!)
  const medoChoices = getEncounter003Step(w003).choices.map((c) => c.id);
  assert.equal(medoChoices.includes('resistir_nome_003'), true);
  assert.equal(medoChoices.includes('hesitar_nome_003'), false);

  const fillLevels = [0, 0.001, 0.05, 0.051, 0.055, 0.06, 0.08, 1.0];
  for (const fill of fillLevels) {
    const seeded: WorldState = {
      ...w003,
      tableObjects: {
        ...w003.tableObjects,
        xicara: { ...w003.tableObjects.xicara, fill },
      },
    };
    const ringsBefore = seeded.coffeeRings.length;
    const res = advanceEncounter003(seeded, 'resistir_nome_003');
    assert.equal(res.changed, true);

    const expectedLost = Math.min(fill, 0.08);
    const expectedNextFill = Math.max(0, Number((fill - expectedLost).toFixed(6)));
    const expectedDidLeak = expectedLost > 0;

    assert.ok(
      res.world.tableObjects.xicara.fill <= fill + 1e-9,
      `Fill ${fill}: must NEVER create liquid (got ${res.world.tableObjects.xicara.fill})`
    );
    assert.ok(
      Math.abs(res.world.tableObjects.xicara.fill - expectedNextFill) < 1e-6,
      `Fill ${fill}: expected nextFill=${expectedNextFill}, got ${res.world.tableObjects.xicara.fill}`
    );
    assert.ok(
      Math.abs(res.world.encounter003.leakAmountLost - expectedLost) < 1e-6,
      `Fill ${fill}: expected lost=${expectedLost}, got ${res.world.encounter003.leakAmountLost}`
    );
    assert.equal(res.world.encounter003.cupLeaking, expectedDidLeak);
    assert.equal(res.world.encounter003.leakDropCreated, expectedDidLeak);
    assert.equal(res.world.coffeeRings.length, ringsBefore + (expectedDidLeak ? 1 : 0));
    assert.equal(res.audioCue, expectedDidLeak ? 'crack' : 'ceramic');

    // Prose alignment: empty cup NEVER claims coffee seeped onto the saucer
    const stepText = [
      getEncounter003Step(res.world).sensoryProse ?? '',
      ...getEncounter003Step(res.world).lines,
    ].join(' ');
    if (expectedDidLeak) {
      assert.ok(stepText.includes('fio escuro de café') && stepText.includes('gota escura'));
    } else {
      assert.ok(stepText.includes('fissura seca') || stepText.includes('vazia'));
      assert.equal(stepText.includes('fio escuro de café'), false);
    }

    // Idempotency guard: repeating resistir_nome_003 NEVER subtracts again or duplicates ring!
    const repeat = advanceEncounter003(res.world, 'resistir_nome_003');
    assert.equal(repeat.changed, false);
    assert.equal(repeat.world.tableObjects.xicara.fill, res.world.tableObjects.xicara.fill);
    assert.equal(repeat.world.coffeeRings.length, res.world.coffeeRings.length);
  }
});

test('Direct material interactions NEVER fabricate dialogue steps, and verbal answers flow inline (contextualLeadLine) without sidebar hijack', () => {
  const done001 = completeMorning001();
  const w002 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done001)))
  );

  // Move to m002_luz_excessiva via spoken choice vs physical action
  const spoken002 = advanceEncounter002(w002, 'olhar_mesa_002').world;
  const gesture002 = advanceEncounter002(w002, 'olhar_cafe_002').world;
  assert.ok(spoken002.encounter002.contextualLeadLine, 'Spoken comment produces inline contextual reply');
  assert.equal(spoken002.encounter002.activeEverydayReply, null, 'Must not hijack everyday sidebar box');
  assert.equal(
    getEncounter002Step(spoken002).lines[0],
    spoken002.encounter002.contextualLeadLine,
    'Bode answers directly at the opening of his speech'
  );
  assert.equal(gesture002.encounter002.contextualLeadLine, null, 'Pure physical gaze keeps quiet observation');

  // Question vs physical spoon rotation at m002_luz_excessiva
  const angleBefore = gesture002.tableObjects.colher.angle;
  const asked002 = advanceEncounter002(gesture002, 'perguntar_mascara_luz_002').world;
  const rotated002 = advanceEncounter002(gesture002, 'girar_colher_002').world;
  assert.equal(asked002.tableObjects.colher.angle, angleBefore, 'Asking a question does not rotate spoon');
  assert.ok(asked002.encounter002.contextualLeadLine, 'Asking a question receives inline verbal reply');
  assert.equal(getEncounter002Step(asked002).lines[0], asked002.encounter002.contextualLeadLine);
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
  let w003 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );
  w003 = advanceEncounter003(w003, 'notar_quadro_003').world;
  w003 = advanceEncounter003(w003, 'apagar_quadro_003').world;
  const askedErase = advanceEncounter003(w003, 'perguntar_apagar_003').world;
  const gazedBoard = advanceEncounter003(w003, 'olhar_lousa_limpa_003').world;
  assert.ok(askedErase.encounter003.contextualLeadLine, 'Question about erasing gets inline verbal reply');
  assert.equal(askedErase.encounter003.activeEverydayReply, null);
  assert.equal(getEncounter003Step(askedErase).lines[0], askedErase.encounter003.contextualLeadLine);
  assert.equal(gazedBoard.encounter003.contextualLeadLine, null, 'Gazing at slate stays quiet');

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
});

test('Single narrative authority (§2 & §13 A/B/C/D): blocks premature closure from initial states, supports contemplative observation, and keeps reference reading strictly non-mutating', () => {
  // A: Initial states of 001 (mov1_rua & mov2_limiar), 002 (m002_chegada), 003 (m003_chegada) CANNOT be concluded by any shortcut
  const mov1 = createInitialWorldState();
  const mov2 = enterCafeIntoEncounter001(mov1).world;

  for (const state001 of [mov1, mov2]) {
    assert.equal(concludeEpisode(state001, '001', { outcomeMode: 'realized' }).dramaturgia.completedEpisodes.includes('001'), false);
    assert.equal(concludeEpisode(state001, '001', { outcomeMode: 'observed' }).dramaturgia.completedEpisodes.includes('001'), false);
    assert.equal(applyEpisodeAction(state001, '001', 'observe').dramaturgia.completedEpisodes.includes('001'), false);
    assert.equal(executeSceneAction(state001, '001', 'discover_cellar_door').applied, false);
    assert.equal(canDepartCurrentVisit(state001), false);
  }

  // B: 001 with refusal of coffee STILL legitimately concludes & authorizes departure
  let refused001 = enterCafeIntoEncounter001(createInitialWorldState()).world;
  let refusedUsed = false;
  for (let i = 0; i < 30 && !refused001.dramaturgia.completedEpisodes.includes('001'); i++) {
    const st = getEncounter001Step(refused001);
    if (st.stepId === 'mov7_olhar_porta' && !refused001.encounter001.doorDiscovered) {
      refused001 = inspectCellarDoorInEncounter001(refused001).world;
      continue;
    }
    if (!refusedUsed && st.choices.some((c) => c.id === 'esperar_cafe')) {
      refusedUsed = true;
      refused001 = advanceEncounter001(refused001, 'esperar_cafe').world;
      continue;
    }
    refused001 = advanceEncounter001(refused001, st.choices[0].id).world;
  }
  assert.equal(refused001.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(canDepartCurrentVisit(refused001), true);

  // Initial state of 002 (m002_chegada) blocks shortcuts
  const m002Start = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(refused001)))
  );
  assert.equal(m002Start.encounter002.stepId, 'm002_chegada');
  assert.equal(concludeEpisode(m002Start, '002', { outcomeMode: 'realized' }).dramaturgia.completedEpisodes.includes('002'), false);
  assert.equal(concludeEpisode(m002Start, '002', { outcomeMode: 'observed' }).dramaturgia.completedEpisodes.includes('002'), false);
  assert.equal(applyEpisodeAction(m002Start, '002', 'observe').dramaturgia.completedEpisodes.includes('002'), false);
  assert.equal(executeSceneAction(m002Start, '002', 'compare_reflections_002').applied, false);
  assert.equal(canDepartCurrentVisit(m002Start), false);

  // Initial state of 003 (m003_chegada) blocks shortcuts
  const done002 = completeMorning002(refused001);
  const m003Start = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );
  assert.equal(m003Start.encounter003.stepId, 'm003_chegada');
  assert.equal(concludeEpisode(m003Start, '003', { outcomeMode: 'realized' }).dramaturgia.completedEpisodes.includes('003'), false);
  assert.equal(concludeEpisode(m003Start, '003', { outcomeMode: 'observed' }).dramaturgia.completedEpisodes.includes('003'), false);
  assert.equal(applyEpisodeAction(m003Start, '003', 'observe').dramaturgia.completedEpisodes.includes('003'), false);
  assert.equal(executeSceneAction(m003Start, '003', 'label_medo_jar_003').applied, false);
  assert.equal(canDepartCurrentVisit(m003Start), false);

  // C: Unified contemplative observation concludes as 'observed' ONLY after real encounter steps complete
  let contemp = beginContemplativeScene(m002Start, '002').world;
  assert.equal(getEpisodeParticipationContext(refused001, '001'), 'campaign_realized');
  // Partial steps do NOT authorize conclusion
  contemp = advanceContemplativeScene(contemp).world;
  assert.equal(contemp.dramaturgia.completedEpisodes.includes('002'), false);
  assert.equal(concludeEpisode(contemp, '002', { outcomeMode: 'observed' }).dramaturgia.completedEpisodes.includes('002'), false);
  for (let i = 0; i < 25 && contemp.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    contemp = advanceContemplativeScene(contemp).world;
  }
  assert.equal(contemp.dramaturgia.completedEpisodes.includes('002'), true);
  assert.equal(contemp.dramaturgia.sceneRuntime.episodeOutcomes['002'], 'observed');
  assert.equal(getEpisodeParticipationContext(contemp, '002'), 'contemplative_observed');

  // D: Reference reading never fabricates events or concludes an episode
  const afterRef = recordReferenceReading(m003Start, '010');
  assert.equal(afterRef.dramaturgia.completedEpisodes.includes('010'), false);
  assert.equal(afterRef.dramaturgia.completedEpisodes.includes('003'), false);
  assert.equal(getEpisodeParticipationContext(afterRef, '010'), 'reference_reading');
  assert.equal(getEpisodeParticipationContext(m003Start, '003', true), 'isolated_revisit');
});

test('003 chalkboard persistence, save/reload mid-scene, fast progression, reducedMotion, and farewell/interval reload guards (§13 I/J/K)', () => {
  const done002 = completeMorning002(completeMorning001());
  let w003 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );
  w003 = { ...w003, reducedMotion: true };

  // Stage 1: written — persists across save/reload even in reducedMotion
  w003 = advanceEncounter003(w003, 'notar_quadro_003').world;
  assert.equal(w003.encounter003.chalkBoardStage, 'written');
  assert.equal(w003.encounter003.chalkWordsErased, false);
  const reloadWritten = hydrateWorldState(JSON.parse(JSON.stringify(w003)));
  assert.equal(reloadWritten.encounter003.chalkBoardStage, 'written');
  assert.equal(reloadWritten.encounter003.chalkWordsErased, false);

  // Stage 2: erased (via advanceChalkboardEraseIn003 or choice) — persists across save/reload
  w003 = advanceChalkboardEraseIn003(reloadWritten).world;
  assert.equal(w003.encounter003.chalkBoardStage, 'erased');
  assert.equal(w003.encounter003.chalkWordsErased, true);
  const reloadErased = hydrateWorldState(JSON.parse(JSON.stringify(w003)));
  assert.equal(reloadErased.encounter003.chalkBoardStage, 'erased');
  assert.equal(reloadErased.encounter003.chalkWordsErased, true);

  // Stage 3: reappeared — persists across save/reload
  w003 = advanceEncounter003(reloadErased, 'perguntar_apagar_003').world;
  w003 = advanceEncounter003(w003, 'perguntar_rachadura_003').world;
  w003 = advanceEncounter003(w003, 'abrir_frasco_escuro_003').world;
  assert.equal(w003.encounter003.chalkBoardStage, 'reappeared');
  const reloadReappeared = hydrateWorldState(JSON.parse(JSON.stringify(w003)));
  assert.equal(reloadReappeared.encounter003.chalkBoardStage, 'reappeared');
  assert.equal(reloadReappeared.encounter003.medoReappeared, true);

  // Leak & naming save/reload preserve exact fill, rings, and flags without duplicating
  w003 = advanceEncounter003(reloadReappeared, 'resistir_nome_003').world;
  const ringsAtLeak = w003.coffeeRings.length;
  const fillAtLeak = w003.tableObjects.xicara.fill;
  const reloadLeak = hydrateWorldState(JSON.parse(JSON.stringify(w003)));
  assert.equal(reloadLeak.encounter003.cupLeaking, true);
  assert.equal(reloadLeak.coffeeRings.length, ringsAtLeak);
  assert.equal(reloadLeak.tableObjects.xicara.fill, fillAtLeak);

  w003 = advanceEncounter003(reloadLeak, 'dizer_medo_003').world;
  const reloadNamed = hydrateWorldState(JSON.parse(JSON.stringify(w003)));
  assert.equal(reloadNamed.encounter003.medoSpokenByProtagonist, true);
  assert.equal(reloadNamed.encounter003.cafeBreathed, true);

  w003 = advanceEncounter003(reloadNamed, 'acompanhar_rotulo_003').world;
  w003 = advanceEncounter003(w003, 'fixar_frasco_prateleira_003').world;

  // Save/reload during farewell (departed, farewellCompleted: false) & interval (departed, farewellCompleted: true)
  const inFarewell = departCurrentVisit(w003);
  const reloadFarewell = hydrateWorldState(JSON.parse(JSON.stringify(inFarewell)));
  assert.equal(reloadFarewell.visit.phase, 'departed');
  assert.equal(reloadFarewell.visit.farewellCompleted, false);
  assert.equal(reloadFarewell.visit.pendingNextEpisodeId, '004');

  const inInterval = completeFarewellToInterval(reloadFarewell);
  const reloadInterval = hydrateWorldState(JSON.parse(JSON.stringify(inInterval)));
  assert.equal(reloadInterval.visit.phase, 'departed');
  assert.equal(reloadInterval.visit.farewellCompleted, true);
  assert.equal(reloadInterval.visit.pendingNextEpisodeId, '004');
  // Cannot reopen same visit after farewellCompleted === true
  assert.equal(returnToSameVisitFromFarewell(reloadInterval), reloadInterval);
});

test('Unified contemplative participation (§1): blocks unauthorized episode jump, enforces core 003 events, and conserves empty cup', () => {
  const fresh = createInitialWorldState();
  // Cannot jump from 001 straight to 002 or 003 via beginContemplativeScene
  const jump002 = beginContemplativeScene(fresh, '002');
  assert.equal(jump002.applied, false);
  assert.equal(jump002.world.dramaturgia.activeEpisodeId, '001');
  const jump003 = beginContemplativeScene(fresh, '003');
  assert.equal(jump003.applied, false);
  assert.equal(jump003.world.dramaturgia.activeEpisodeId, '001');

  // Reach 003 legitimately, drain cup to empty (0), and confirm forged contemplativeVerifiedEpisodes CANNOT bypass resistance / Medo
  const done002 = completeMorning002(completeMorning001());
  const m003Empty: WorldState = {
    ...beginNextVisitFromInterval(
      enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
    ),
    tableObjects: {
      ...done002.tableObjects,
      xicara: { ...done002.tableObjects.xicara, fill: 0 },
    },
  };
  const forgedObserved: WorldState = {
    ...m003Empty,
    dramaturgia: {
      ...m003Empty.dramaturgia,
      sceneRuntime: {
        ...m003Empty.dramaturgia.sceneRuntime,
        contemplativeVerifiedEpisodes: ['003'],
      },
    },
  };
  assert.equal(
    concludeEpisode(forgedObserved, '003', { outcomeMode: 'observed' }).dramaturgia.completedEpisodes.includes('003'),
    false,
    'Observed conclusion of 003 MUST fail without resistance and pronouncing Medo'
  );

  // Genuine unified contemplative walkthrough of 003 with empty cup executes all core events and creates zero liquid
  let c003 = beginContemplativeScene(m003Empty, '003').world;
  for (let i = 0; i < 25 && c003.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    c003 = advanceContemplativeScene(c003).world;
  }
  assert.equal(c003.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(c003.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(c003.dramaturgia.sceneRuntime.episodeOutcomes['003'], 'observed');
  assert.equal(c003.encounter003.resistanceSpoken, true);
  assert.equal(c003.encounter003.medoSpokenByProtagonist, true);
  assert.equal(c003.encounter003.leakDropCreated, false);
  assert.equal(c003.encounter003.leakAmountLost, 0);
  assert.equal(c003.tableObjects.xicara.fill, 0);
  assert.equal(c003.visit.phase, 'lingering');
  assert.equal(canDepartCurrentVisit(c003), true);
});

test('Companion aid advance routing (§2): routes 001/002/003 through shared visit farewell flow while preserving 004+ direct advance', () => {
  const fresh = createInitialWorldState();
  // Before legitimate completion, companion aid advance MUST be rejected
  const blocked = routeCompanionAdvance(fresh, '002');
  assert.equal(blocked.rejected, true);
  assert.equal(blocked.world.dramaturgia.activeEpisodeId, '001');

  // After legitimate 001 completion, companion aid routes into farewell (visit.phase='departed'), NOT direct 002 jump
  const done001 = completeMorning001();
  const routed001 = routeCompanionAdvance(done001, '002');
  assert.equal(routed001.routedToVisitFlow, true);
  assert.equal(routed001.enteredDirectly, false);
  assert.equal(routed001.world.dramaturgia.activeEpisodeId, '001');
  assert.equal(routed001.world.visit.phase, 'departed');
  assert.equal(routed001.world.visit.farewellCompleted, false);
  assert.equal(routed001.world.visit.pendingNextEpisodeId, '002');

  // Same for 002 -> 003 and 003 -> 004
  const done002 = completeMorning002(done001);
  const routed002 = routeCompanionAdvance(done002, '003');
  assert.equal(routed002.routedToVisitFlow, true);
  assert.equal(routed002.world.dramaturgia.activeEpisodeId, '002');
  assert.equal(routed002.world.visit.phase, 'departed');
  assert.equal(routed002.world.visit.pendingNextEpisodeId, '003');

  let w003 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(routed002.world))
  );
  w003 = beginContemplativeScene(w003, '003').world;
  for (let i = 0; i < 25 && w003.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w003 = advanceContemplativeScene(w003).world;
  }
  const routed003 = routeCompanionAdvance(w003, '004');
  assert.equal(routed003.routedToVisitFlow, true);
  assert.equal(routed003.world.dramaturgia.activeEpisodeId, '003');
  assert.equal(routed003.world.visit.phase, 'departed');
  assert.equal(routed003.world.visit.pendingNextEpisodeId, '004');

  // 004 now also participates in the shared visit farewell flow (001–010), while 011+ preserves direct progression
  let w004 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(routed003.world))
  );
  assert.equal(w004.dramaturgia.activeEpisodeId, '004');
  // Before completing 004, companion advance MUST be rejected
  assert.equal(routeCompanionAdvance(w004, '005').rejected, true);
  // Once 004 is completed via unified contemplative accompaniment, companion advance routes through farewell -> interval
  w004 = beginContemplativeScene(w004, '004').world;
  for (let i = 0; i < 20 && w004.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w004 = advanceContemplativeScene(w004).world;
  }
  const routed004 = routeCompanionAdvance(w004, '005');
  assert.equal(routed004.routedToVisitFlow, true);
  assert.equal(routed004.world.visit.phase, 'departed');
  assert.equal(routed004.world.visit.pendingNextEpisodeId, '005');

  // 011 now also belongs to the consolidated Portal I visit sequence (001–017)
  const w011Done: WorldState = {
    ...w004,
    encounter011: {
      ...w004.encounter011,
      stepId: 'm011_silencio_livre',
      bowlPlacedNearDoor: true,
      clothPlacedBesideBowl: true,
      gaveSpace: true,
      animalState: 'drinking',
      waterLevel: 0.54,
      conversationFinished: true,
    },
    dramaturgia: {
      ...w004.dramaturgia,
      activeEpisodeId: '011',
      completedEpisodes: [...w004.dramaturgia.completedEpisodes, '011'],
    },
  };
  const routed011 = routeCompanionAdvance(w011Done, '012');
  assert.equal(routed011.routedToVisitFlow, true);
  assert.equal(routed011.enteredDirectly, false);
  assert.equal(routed011.world.visit.phase, 'departed');
  assert.equal(routed011.world.visit.pendingNextEpisodeId, '012');

  // Portal II episodes (018+) stay outside CONSOLIDATED_MORNING_SEQUENCE and preserve direct progression
  const w018: WorldState = {
    ...w004,
    dramaturgia: { ...w004.dramaturgia, activeEpisodeId: '018' },
  };
  const direct019 = routeCompanionAdvance(w018, '019');
  assert.equal(direct019.routedToVisitFlow, false);
  assert.equal(direct019.enteredDirectly, true);
  assert.equal(direct019.world.dramaturgia.activeEpisodeId, '019');
});

test('touchCrackIn003 post-naming description (§7): never describes coffee traces when empty cup stayed dry, and recalls trace when cup leaked', () => {
  const done002 = completeMorning002(completeMorning001());
  const base003 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );

  // Case A: Empty cup (fill = 0) -> no leak -> post-naming touchCrackIn003 MUST stay completely dry
  let dry003: WorldState = {
    ...base003,
    tableObjects: {
      ...base003.tableObjects,
      xicara: { ...base003.tableObjects.xicara, fill: 0 },
    },
  };
  dry003 = advanceEncounter003(dry003, 'notar_quadro_003').world;
  dry003 = advanceChalkboardEraseIn003(dry003).world;
  dry003 = advanceEncounter003(dry003, 'olhar_lousa_limpa_003').world;
  dry003 = advanceEncounter003(dry003, 'perguntar_rachadura_003').world;
  dry003 = advanceEncounter003(dry003, 'abrir_frasco_escuro_003').world;
  dry003 = advanceEncounter003(dry003, 'resistir_nome_003').world;
  assert.equal(dry003.encounter003.leakDropCreated, false);
  assert.equal(dry003.encounter003.leakAmountLost, 0);
  dry003 = advanceEncounter003(dry003, 'dizer_medo_003').world;
  const touchedDry = touchCrackIn003(dry003).world;
  assert.match(touchedDry.lastObservation, /seca|vazia/i);
  assert.match(touchedDry.lastObservation, /Nenhum líquido vazou/i);
  assert.doesNotMatch(touchedDry.lastObservation, /rastro escuro|lembrança do que vazou/i);

  // Case B: Full cup (fill = 1.0) -> leaked -> post-naming touchCrackIn003 accurately recalls the dark saucer trace
  let wet003: WorldState = {
    ...base003,
    tableObjects: {
      ...base003.tableObjects,
      xicara: { ...base003.tableObjects.xicara, fill: 1 },
    },
  };
  wet003 = advanceEncounter003(wet003, 'notar_quadro_003').world;
  wet003 = advanceChalkboardEraseIn003(wet003).world;
  wet003 = advanceEncounter003(wet003, 'olhar_lousa_limpa_003').world;
  wet003 = advanceEncounter003(wet003, 'perguntar_rachadura_003').world;
  wet003 = advanceEncounter003(wet003, 'abrir_frasco_escuro_003').world;
  wet003 = advanceEncounter003(wet003, 'resistir_nome_003').world;
  assert.equal(wet003.encounter003.leakDropCreated, true);
  assert.ok(wet003.encounter003.leakAmountLost > 0);
  wet003 = advanceEncounter003(wet003, 'dizer_medo_003').world;
  const touchedWet = touchCrackIn003(wet003).world;
  assert.match(touchedWet.lastObservation, /rastro escuro/i);
});

test('Nigredo campaign scope (§1 & §7) and five-rupture staging regime readiness (§6)', () => {
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.bookTitle, 'Livro I — Nigredo: A Descida ao Porão');
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.totalCups, 85);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.totalPortals, 5);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.totalRuptures, 5);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.arcs.length, 5);
  assert.deepEqual(
    NIGREDO_CAMPAIGN_SCOPE.arcs.map((a) => [a.roman, a.title, a.startCup, a.endCup, a.ruptureId, a.ruptureTitle]),
    [
      ['I', 'Luz e Sombra', 1, 17, 'ruptura_1', 'O Espelho do Porão'],
      ['II', 'Ordem e Caos', 18, 34, 'ruptura_2', 'A Cafeteria Fora do Lugar'],
      ['III', 'Razão e Intuição', 35, 51, 'ruptura_3', 'A Xícara que Soube Antes'],
      ['IV', 'Masculino e Feminino', 52, 68, 'ruptura_4', 'O Espelho Partido em Dois'],
      ['V', 'Apego e Desapego', 69, 85, 'ruptura_5', 'A Chave Devolvida'],
    ]
  );
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.arcs[4].isCampaignEnding, true);

  for (const id of ['001', '002', '003'] as const) {
    const profile = getEpisodeStagingProfile(id);
    assert.equal(profile.regime, 'xicara_cotidiana');
    assert.equal(profile.requiresVisitDepartureCycle, true);
    assert.equal(profile.isCampaignFinale, false);
  }
  for (const id of ['ruptura_1', 'ruptura_2', 'ruptura_3', 'ruptura_4', 'ruptura_5'] as const) {
    const profile = getEpisodeStagingProfile(id);
    assert.equal(profile.regime, 'ruptura_transformacao');
    assert.equal(profile.requiresVisitDepartureCycle, false);
    assert.equal(profile.allowsAbsentBode, true);
    assert.equal(profile.allowsCustomFraming, true);
    assert.equal(profile.allowsRepurposedObjects, true);
    assert.equal(profile.allowsEnvironmentProtagonism, true);
    assert.equal(profile.allowsUnconventionalEnding, true);
    assert.equal(profile.isCampaignFinale, id === 'ruptura_5');
  }
});

test('§8.1 Contemplative start from rainy street (mov1_rua) NEVER skips arrival or jumps to mov5_pergunta_humana_1', () => {
  const fresh = createInitialWorldState();
  assert.equal(isUnifiedContemplativeEpisode('001'), true);
  assert.equal(fresh.encounter001.stepId, 'mov1_rua');

  const started = beginContemplativeScene(fresh, '001');
  assert.equal(started.applied, true);
  assert.equal(started.world.dramaturgia.sceneRuntime.contemplativeActive, true);
  // MUST remain on the rainy street — zero skipped arrival or premature coffee
  assert.equal(started.world.encounter001.stepId, 'mov1_rua');
  assert.equal(started.world.dramaturgia.sceneRuntime.arrivedFromRain, false);
  assert.equal(started.world.encounter001.coffeeServedInEncounter, false);
  assert.equal(started.world.encounter001.doorDiscovered, false);

  // First observant step crosses threshold into mov2_limiar (wide hall), NOT mov5_pergunta_humana_1
  const step1 = advanceContemplativeScene(started.world);
  assert.equal(step1.finished, false);
  assert.equal(step1.world.encounter001.stepId, 'mov2_limiar');
  assert.equal(step1.world.encounter001.framing, 'plano_amplo');
  assert.equal(step1.world.dramaturgia.sceneRuntime.arrivedFromRain, true);
  assert.equal(step1.world.encounter001.coffeeServedInEncounter, false);

  // Step to personal coffee decision, choose explicitly, then finish to natural closure
  let w = step1.world;
  let pausedAtCoffee = false;
  for (let i = 0; i < 30 && w.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(w);
    w = res.world;
    if (res.awaitingDecision) {
      pausedAtCoffee = true;
      assert.equal(w.encounter001.stepId, 'mov4_oferta_cafe');
      assert.equal(w.encounter001.coffeeServedInEncounter, false);
      w = advanceEncounter001(w, 'aceitar_cafe').world;
    }
  }
  assert.equal(pausedAtCoffee, true);
  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(w.encounter001.stepId, 'mov8_silencio_livre');
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'observed');
  assert.equal(w.visit.phase, 'lingering');
  assert.equal(canDepartCurrentVisit(w), true);
});

test('§8.2 Legitimate refusal of first coffee is strictly respected under contemplative participation', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  // Walk actively until mov4_oferta_cafe and refuse the coffee legitimately
  for (let i = 0; i < 10 && w.encounter001.stepId !== 'mov4_oferta_cafe'; i++) {
    const step = getEncounter001Step(w);
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  assert.equal(w.encounter001.stepId, 'mov4_oferta_cafe');
  w = advanceEncounter001(w, 'esperar_cafe').world;
  assert.equal(w.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(w.encounter001.coffeeOfferStatus, 'waiting');
  assert.equal(w.encounter001.coffeeServedInEncounter, false);
  assert.equal(w.tableObjects.xicara.fill, 0);

  // Activate contemplative accompaniment right after refusal — MUST NOT serve coffee against refusal!
  w = beginContemplativeScene(w, '001').world;
  for (let i = 0; i < 25 && w.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w = advanceContemplativeScene(w).world;
    assert.equal(w.encounter001.coffeeServedInEncounter, false, 'Coffee must NEVER be forced after legitimate refusal');
    assert.equal(w.tableObjects.xicara.fill, 0, 'Empty cup must remain empty after legitimate refusal');
  }
  assert.equal(w.encounter001.steamSource, 'bode_cup');
  assert.equal(w.encounter001.steamStaircaseActive, true);
  assert.equal(w.encounter001.doorDiscovered, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'observed');
  assert.equal(canDepartCurrentVisit(w), true);
});

test('§8.3 Chalkboard in 003 NEVER writes and erases simultaneously under contemplative participation, and Bode delegates gestures cleanly', () => {
  const done002 = completeMorning002(completeMorning001());
  let w003 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );
  assert.equal(w003.encounter003.chalkBoardStage, 'blank');
  assert.equal(w003.encounter003.chalkWordsErased, false);

  w003 = beginContemplativeScene(w003, '003').world;
  // Step 1: notar_quadro_003 -> chalkboard is WRITTEN and NOT erased yet!
  w003 = advanceContemplativeScene(w003).world;
  assert.equal(w003.encounter003.stepId, 'm003_quadro_palavras');
  assert.equal(w003.encounter003.chalkBoardStage, 'written');
  assert.equal(w003.encounter003.chalkWordsErased, false);

  // Step 2: apagar_quadro_003 -> chalkboard transitions to ERASED in its own step
  w003 = advanceContemplativeScene(w003).world;
  assert.equal(w003.encounter003.stepId, 'm003_quadro_palavras');
  assert.equal(w003.encounter003.chalkBoardStage, 'erased');
  assert.equal(w003.encounter003.chalkWordsErased, true);
  assert.equal(w003.encounter003.medoReappeared, false);

  // Remaining steps let O Bode open the dark jar, trigger Medo reappearance, resistance, naming, labeling, shelving
  for (let i = 0; i < 20 && w003.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w003 = advanceContemplativeScene(w003).world;
  }
  assert.equal(w003.encounter003.chalkBoardStage, 'reappeared');
  assert.ok(w003.encounter003.openedJars.includes('medo_escuro'));
  assert.equal(w003.encounter003.resistanceSpoken, true);
  assert.equal(w003.encounter003.medoSpokenByProtagonist, true);
  assert.equal(w003.encounter003.labelWrittenByBode, true);
  assert.equal(w003.encounter003.jarPlacedOnShelf, true);
  assert.equal(w003.dramaturgia.completedEpisodes.includes('003'), true);
});

test('§8.4 Interruption and resumption of contemplative participation mid-encounter preserves exact state without reset or skips', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = beginContemplativeScene(w, '001').world;
  // Take 2 contemplative steps
  w = advanceContemplativeScene(w).world;
  w = advanceContemplativeScene(w).world;
  const pausedStepId = w.encounter001.stepId;
  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, true);

  // Interrupt contemplative accompaniment -> player regains control at exact same step
  w = cancelContemplativeScene(w);
  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(w.encounter001.stepId, pausedStepId);

  // Player executes 1 active choice by hand
  const activeStep = getEncounter001Step(w);
  assert.ok(activeStep.choices.length > 0);
  w = advanceEncounter001(w, activeStep.choices[0].id).world;
  const stepAfterManual = w.encounter001.stepId;
  assert.notEqual(stepAfterManual, pausedStepId);

  // Resume contemplative accompaniment from the exact post-manual step and finish
  const resumed = beginContemplativeScene(w, '001');
  assert.equal(resumed.applied, true);
  assert.equal(resumed.world.encounter001.stepId, stepAfterManual);
  w = resumed.world;
  for (let i = 0; i < 30 && w.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(w);
    w = res.world;
    if (res.awaitingDecision) {
      w = advanceEncounter001(w, 'aceitar_cafe').world;
    }
  }
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(w.encounter001.stepId, 'mov8_silencio_livre');
  assert.equal(canDepartCurrentVisit(w), true);
});

test('§8.5 Isolated revisit of completed 001 during active morning 002 NEVER corrupts activeEpisodeId or visit.episodeId', () => {
  const done001 = completeMorning001();
  const active002 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done001)))
  );
  assert.equal(active002.dramaturgia.activeEpisodeId, '002');
  assert.equal(active002.visit.episodeId, '002');
  assert.equal(active002.visit.phase, 'active');

  // Bug 3 regression guard: calling beginContemplativeScene(active002, '001') directly MUST be rejected without mutating activeEpisodeId!
  const directRevisitAttempt = beginContemplativeScene(active002, '001');
  assert.equal(directRevisitAttempt.applied, false);
  assert.equal(directRevisitAttempt.world.dramaturgia.activeEpisodeId, '002');
  assert.equal(directRevisitAttempt.world.visit.episodeId, '002');
  assert.equal(directRevisitAttempt.world.dramaturgia.sceneRuntime.contemplativeActive, false);

  // Proper isolated revisit session synchronizes BOTH activeEpisodeId and visit.episodeId to '001'
  const revisitSession = createIsolatedRevisitSession(active002, '001');
  assert.equal(revisitSession.revisitWorld.dramaturgia.activeEpisodeId, '001');
  assert.equal(revisitSession.revisitWorld.visit.episodeId, '001');
  assert.equal(revisitSession.revisitWorld.visit.phase, 'active');
  assert.equal(revisitSession.revisitWorld.encounter001.stepId, 'mov2_limiar');

  // Running unified contemplative inside the isolated revisit works cleanly (pausing for coffee choice)
  let rev = beginContemplativeScene(revisitSession.revisitWorld, '001').world;
  for (let i = 0; i < 30 && rev.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(rev);
    rev = res.world;
    if (res.awaitingDecision) {
      rev = advanceEncounter001(rev, 'aceitar_cafe').world;
    }
  }
  assert.equal(rev.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(rev.visit.episodeId, '001');

  // Exiting isolated revisit restores active morning 002 completely untouched!
  const restored = exitIsolatedRevisitSession(revisitSession.campaignBackup);
  assert.equal(restored.dramaturgia.activeEpisodeId, '002');
  assert.equal(restored.visit.episodeId, '002');
  assert.equal(restored.visit.phase, 'active');
  assert.equal(restored.encounter002.stepId, 'm002_chegada');
  assert.equal(restored.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(restored.dramaturgia.completedEpisodes.includes('002'), false);
});

test('§7.1 Personal decision vs delegation: contemplative 001 pauses at coffee offer for explicit accept OR refuse without silent authorization', () => {
  // Walk contemplatively from mov1_rua until mov4_oferta_cafe
  let base = beginContemplativeScene(createInitialWorldState(), '001').world;
  let reachedDecision = false;
  for (let i = 0; i < 15; i++) {
    const res = advanceContemplativeScene(base);
    base = res.world;
    if (res.awaitingDecision) {
      reachedDecision = true;
      break;
    }
  }
  assert.equal(reachedDecision, true);
  assert.equal(base.encounter001.stepId, 'mov4_oferta_cafe');
  assert.equal(base.encounter001.coffeeServedInEncounter, false);
  assert.equal(base.tableObjects.xicara.fill, 0);
  assert.equal(base.dramaturgia.sceneRuntime.contemplativeActive, true);

  // Calling advanceContemplativeScene again MUST NOT force coffee!
  const stillPaused = advanceContemplativeScene(base);
  assert.equal(stillPaused.awaitingDecision, true);
  assert.equal(stillPaused.world.encounter001.stepId, 'mov4_oferta_cafe');
  assert.equal(stillPaused.world.encounter001.coffeeServedInEncounter, false);
  assert.equal(stillPaused.world.tableObjects.xicara.fill, 0);

  // Branch A: Player explicitly accepts coffee -> contemplative resumes cleanly with coffee served
  let accepted = advanceEncounter001(base, 'aceitar_cafe').world;
  assert.equal(accepted.encounter001.coffeeServedInEncounter, true);
  assert.ok(accepted.tableObjects.xicara.fill > 0.2);
  assert.equal(accepted.dramaturgia.sceneRuntime.contemplativeActive, true);
  for (let i = 0; i < 25 && accepted.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    accepted = advanceContemplativeScene(accepted).world;
  }
  assert.equal(accepted.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(accepted.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(accepted.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'observed');

  // Branch B: Player explicitly refuses coffee -> contemplative resumes cleanly WITHOUT ever serving coffee
  let refused = advanceEncounter001(base, 'esperar_cafe').world;
  assert.equal(refused.encounter001.coffeeServedInEncounter, false);
  assert.equal(refused.tableObjects.xicara.fill, 0);
  assert.equal(refused.dramaturgia.sceneRuntime.contemplativeActive, true);
  for (let i = 0; i < 25 && refused.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    refused = advanceContemplativeScene(refused).world;
    assert.equal(refused.encounter001.coffeeServedInEncounter, false);
    assert.equal(refused.tableObjects.xicara.fill, 0);
  }
  assert.equal(refused.encounter001.steamSource, 'bode_cup');
  assert.equal(refused.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(refused.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(refused.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'observed');
});

test('§7.2 Shared closure cleanup: manual final choice during contemplative accompaniment clears contemplativeActive in 001 and 003', () => {
  // 001: run contemplatively until mov8_empurra_xicara, then finish manually via ficar_a_mesa
  let w1 = beginContemplativeScene(enterCafeIntoEncounter001(createInitialWorldState()).world, '001').world;
  for (let i = 0; i < 30 && w1.encounter001.stepId !== 'mov8_empurra_xicara'; i++) {
    const res = advanceContemplativeScene(w1);
    w1 = res.world;
    if (res.awaitingDecision) {
      w1 = advanceEncounter001(w1, 'aceitar_cafe').world;
    }
  }
  assert.equal(w1.encounter001.stepId, 'mov8_empurra_xicara');
  assert.equal(w1.dramaturgia.sceneRuntime.contemplativeActive, true);

  // Player finishes manually!
  const manualClosed001 = advanceEncounter001(w1, 'ficar_a_mesa').world;
  assert.equal(manualClosed001.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(manualClosed001.visit.phase, 'lingering');
  assert.equal(manualClosed001.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(manualClosed001.dramaturgia.sceneRuntime.contemplativeEpisodeId, null);
  assert.equal(manualClosed001.dramaturgia.sceneRuntime.contemplativeBeatIndex, 0);

  // 003: start contemplatively until m003_rotulo_medo, then finish manually via fixar_frasco_prateleira_003
  const done002 = completeMorning002(manualClosed001);
  let w3 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done002)))
  );
  w3 = beginContemplativeScene(w3, '003').world;
  for (let i = 0; i < 20 && w3.encounter003.stepId !== 'm003_rotulo_medo'; i++) {
    w3 = advanceContemplativeScene(w3).world;
  }
  assert.equal(w3.encounter003.stepId, 'm003_rotulo_medo');
  assert.equal(w3.dramaturgia.sceneRuntime.contemplativeActive, true);

  const manualClosed003 = advanceEncounter003(w3, 'fixar_frasco_prateleira_003').world;
  assert.equal(manualClosed003.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(manualClosed003.visit.phase, 'lingering');
  assert.equal(manualClosed003.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(manualClosed003.dramaturgia.sceneRuntime.contemplativeEpisodeId, null);
});

test('§7.3 Historical coherence of isolated 003 (and 002) revisit: NO premature Medo label or future history, and full campaign restoration on exit', () => {
  const done001 = completeMorning001();
  const done002 = completeMorning002(done001);
  const done003 = completeMorning003(done002);
  // Advance legitimately into 004 so campaign is beyond 003 with full 003 traces
  const active004 = beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(done003)))
  );
  assert.equal(active004.dramaturgia.activeEpisodeId, '004');
  assert.equal(active004.dramaturgia.medoLabeled, true);
  assert.ok(active004.narrativeObjects.frasco_medo.properties.includes('rotulado_medo'));
  assert.ok(active004.narrativeObjects.frasco_medo.history.length > 0);

  // Revisit 003 in isolation
  const revisit003 = createIsolatedRevisitSession(active004, '003');
  const r3 = revisit003.revisitWorld;
  assert.equal(r3.dramaturgia.activeEpisodeId, '003');
  assert.equal(r3.visit.episodeId, '003');
  assert.equal(r3.visit.phase, 'active');
  assert.equal(r3.encounter003.stepId, 'm003_chegada');
  assert.equal(r3.encounter003.chalkBoardStage, 'blank');
  assert.equal(r3.encounter003.chalkWordsErased, false);
  assert.equal(r3.encounter003.openedJars.length, 0);
  // MUST NOT anticipate 003 completion, Medo label, or post-003 jar history!
  assert.equal(r3.dramaturgia.medoLabeled, false);
  assert.equal(r3.dramaturgia.completedEpisodes.includes('003'), false);
  assert.equal(r3.dramaturgia.sceneRuntime.episodeOutcomes['003'], undefined);
  assert.equal(r3.dramaturgia.sceneRuntime.scene003MedoNamed, false);
  assert.equal(r3.dramaturgia.sceneRuntime.scene003ChalkMedoVisible, false);
  assert.equal(r3.narrativeObjects.frasco_medo.present, true);
  assert.equal(r3.narrativeObjects.frasco_medo.status, 'Sem rótulo, fechado na prateleira');
  assert.equal(r3.narrativeObjects.frasco_medo.properties.includes('rotulado_medo'), false);
  assert.equal(r3.narrativeObjects.frasco_medo.history.length, 1);
  assert.equal(
    r3.narrativeObjects.frasco_medo.history[0]?.event,
    'Surgiu na prateleira de boticário da Bancada.',
  );
  assert.equal(
    r3.narrativeObjects.frasco_medo.history.some((ev) => /medo|r[oó]tul|abert/i.test(ev.event)),
    false,
  );
  assert.equal(r3.narrativeObjects.xicara_segunda.present, false);
  // Prior 001 & 002 vestiges ARE preserved cleanly
  assert.equal(r3.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(r3.dramaturgia.completedEpisodes.includes('002'), true);
  assert.equal(r3.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(r3.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);

  // Also verify revisiting 002 from active004 strips BOTH 002 and 003 future consequences
  const revisit002 = createIsolatedRevisitSession(active004, '002');
  const r2 = revisit002.revisitWorld;
  assert.equal(r2.dramaturgia.activeEpisodeId, '002');
  assert.equal(r2.dramaturgia.medoLabeled, false);
  assert.equal(r2.dramaturgia.sceneRuntime.clothStained, false);
  assert.equal(r2.dramaturgia.completedEpisodes.includes('002'), false);
  assert.equal(r2.dramaturgia.completedEpisodes.includes('003'), false);
  assert.equal(r2.narrativeObjects.frasco_medo.present, false);
  assert.equal(r2.narrativeObjects.frasco_medo.history.length, 0);

  // Exiting revisit MUST restore the main campaign 100% intact (004 active, medoLabeled true, jar labeled!)
  const restored = exitIsolatedRevisitSession(revisit003.campaignBackup);
  assert.equal(restored.dramaturgia.activeEpisodeId, '004');
  assert.equal(restored.visit.episodeId, '004');
  assert.equal(restored.dramaturgia.medoLabeled, true);
  assert.equal(restored.dramaturgia.completedEpisodes.includes('003'), true);
  assert.ok(restored.narrativeObjects.frasco_medo.properties.includes('rotulado_medo'));
  assert.ok(restored.narrativeObjects.frasco_medo.history.length > 0);
});

test('§7.4 Nigredo scope production status (planned vs cataloged vs consolidated) and artistic direction slots', () => {
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.productionStatus.plannedCups, 85);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.productionStatus.catalogedCups, 36);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.productionStatus.catalogedRuptures, 2);
  assert.deepEqual(NIGREDO_CAMPAIGN_SCOPE.productionStatus.consolidatedFocusEpisodes, [
    '001',
    '002',
    '003',
    '004',
    '005',
    '006',
    '007',
    '008',
    '009',
    '010',
  ]);
  assert.equal(BODE_ART_INTEGRATION_SLOTS.length, 22);
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeTituloCanonico'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoRepouso'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoManipulandoLivre'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoServindoFerro'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoOlhosFechados'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoOlharXicara'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoEscuta'));
  assert.ok(BODE_ART_INTEGRATION_SLOTS.includes('bodeSentadoMaosJuntas'));
  assert.ok(PROVISIONAL_ART_ASSETS.some((a) => a.category === 'prologo'));
  assert.ok(PROVISIONAL_ART_ASSETS.some((a) => a.category === 'reflexos'));
  assert.ok(PROVISIONAL_ART_ASSETS.some((a) => a.category === 'objetos'));
});

test('Prologue layered parallax, per-movement framing (m4_retorno horn headroom), microanimations, and ritual transition timing', () => {
  // 1. Every prologue movement has an explicit staging entry with non-empty objectPosition
  for (const m of PROLOGUE_MOVEMENTS) {
    const st = getPrologueMovementStaging(m.id);
    assert.equal(st, PROLOGUE_MOVEMENT_STAGING[m.id]);
    assert.ok(st.objectPosition.length > 0, `${m.id} must define explicit objectPosition`);
    assert.ok(st.lights.length >= 1, `${m.id} must define at least one breathing light source`);
  }

  // Not every movement shares a generic center crop
  const uniquePositions = new Set(PROLOGUE_MOVEMENTS.map((m) => getPrologueMovementStaging(m.id).objectPosition));
  assert.ok(uniquePositions.size >= 3, 'Movements must use tailored per-movement framing rather than a single generic crop');

  // 2. m4_retorno strictly preserves Bode head & horns (top-anchored framing + zero vertical drift + tight vertical parallax + gentle top scrim)
  const m4 = getPrologueMovementStaging('m4_retorno');
  assert.equal(m4.objectPosition, '50% 0%');
  assert.equal(m4.transformOrigin, '50% 0%');
  assert.equal(m4.cameraDrift.dyPx, 0, 'm4_retorno vertical camera drift must be 0 to protect horn headroom');
  assert.ok(m4.parallax.midground.maxY <= 3, 'm4_retorno vertical midground parallax must remain tightly bounded');
  assert.equal(m4.topScrimStyle, 'gentle', 'm4_retorno must use gentle top scrim so horn tips remain legible');
  assert.equal(m4.atmosphere.rainZone, 'right_half');
  assert.ok(m4.atmosphere.rainStrength >= 0.45);
  assert.ok(m4.lights.length >= 2, 'm4_retorno should breathe both Bode oil lantern and street window light');
  assert.ok(m4.separatedLayers?.backgroundSrc && m4.separatedLayers?.midgroundSrc, 'm4_retorno must use true separated background and Bode layers');

  // 2b. Verify Bode horn tips remain 100% unclipped across 1280x720, 1440x900, 1920x1080, and 2560x1080 at rest & all 4 pointer extremes
  const viewports = [
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
  ];
  const pointers = [
    { nx: 0, ny: 0 },
    { nx: -1, ny: -1 },
    { nx: 1, ny: -1 },
    { nx: -1, ny: 1 },
    { nx: 1, ny: 1 },
  ];
  const criticalTopY = m4.subjectSafety?.criticalTopYPct ?? 3.89;
  for (const vp of viewports) {
    for (const ptr of pointers) {
      const transforms = computePrologueLayerTransforms('m4_retorno', ptr);
      const hornTop = projectPaintingPointToStage(
        { xPct: 50, yPct: criticalTopY },
        m4.paintingSize,
        vp,
        m4.objectPosition,
        transforms.midground
      );
      assert.ok(
        hornTop.y >= 1,
        `m4_retorno Bode horn top clipped at ${vp.width}x${vp.height} pointer (${ptr.nx},${ptr.ny}): y=${hornTop.y}`
      );
    }
  }

  // 2c. Verify separated layers on m3_deserto and m5_cadeira_xicara + preloader URL list
  const m3 = getPrologueMovementStaging('m3_deserto');
  assert.ok(m3.separatedLayers?.backgroundSrc && m3.separatedLayers?.midgroundSrc && m3.separatedLayers?.foregroundSrc);
  assert.equal(getPrologueMovementAssetUrls('m3_deserto').length >= 3, true);

  // 3. Strict 3-plane parallax depth ordering (|bg| < |mid| < |fg|) on m4_retorno, m5_cadeira_xicara, m6_portal_abertura
  for (const id of ['m4_retorno', 'm5_cadeira_xicara', 'm6_portal_abertura'] as const) {
    const t = computePrologueLayerTransforms(id, { nx: 0.85, ny: -0.65 });
    assert.ok(
      Math.abs(t.background.x) < Math.abs(t.midground.x),
      `${id}: background X (${t.background.x}) must move less than midground X (${t.midground.x})`
    );
    assert.ok(
      Math.abs(t.midground.x) < Math.abs(t.foreground.x),
      `${id}: midground X (${t.midground.x}) must move less than foreground X (${t.foreground.x})`
    );
    assert.notEqual(t.background.cssTransform, t.midground.cssTransform);
    assert.notEqual(t.midground.cssTransform, t.foreground.cssTransform);

    // Reduced motion zeroes all parallax displacement cleanly
    const reduced = computePrologueLayerTransforms(id, { nx: 0.9, ny: 0.9 }, { reducedMotion: true });
    assert.equal(reduced.background.x, 0);
    assert.equal(reduced.midground.x, 0);
    assert.equal(reduced.foreground.x, 0);
    assert.equal(reduced.background.y, 0);
    if (id !== 'm4_retorno') {
      assert.equal(reduced.midground.y, 0);
    }
    assert.equal(reduced.foreground.y, 0);
  }

  // 4. Indoor coffee steam & gothic left-window rain mask on m5_cadeira_xicara; full rain on m6_portal_abertura
  const m5 = getPrologueMovementStaging('m5_cadeira_xicara');
  assert.ok(m5.atmosphere.steamOrigin, 'm5_cadeira_xicara must emit rising steam from the ceramic cup');
  assert.ok(m5.separatedLayers?.backgroundSrc && m5.separatedLayers?.foregroundSrc && m5.separatedLayers?.windowMaskSrc);
  assert.equal(m5.atmosphere.rainZone, 'window_masked');
  assert.ok(m5.atmosphere.rainStrength > 0.25);
  const m5Steam = projectPaintingPointToStage(
    m5.atmosphere.steamOrigin!,
    m5.paintingSize,
    { width: 1440, height: 900 },
    m5.objectPosition,
    computePrologueLayerTransforms('m5_cadeira_xicara', { nx: 0, ny: 0 }).foreground
  );
  assert.ok(m5Steam.x > 400 && m5Steam.x < 1040 && m5Steam.y > 500 && m5Steam.y < 850);

  const m6 = getPrologueMovementStaging('m6_portal_abertura');
  assert.equal(m6.atmosphere.rainZone, 'full');
  assert.ok(m6.atmosphere.rainStrength >= 0.8);

  // 5. Ritual transition timing preserves short overlapping crossfade + contemplative text hold
  assert.ok(PROLOGUE_TRANSITION_TIMING.crossfadeMs >= 600 && PROLOGUE_TRANSITION_TIMING.crossfadeMs <= 1000);
  assert.ok(PROLOGUE_TRANSITION_TIMING.textRevealPauseMs >= 300 && PROLOGUE_TRANSITION_TIMING.textRevealPauseMs < PROLOGUE_TRANSITION_TIMING.crossfadeMs);

  // 6. Audio transition breath is headless-safe (does not throw without Web Audio API)
  assert.doesNotThrow(() => {
    cafeAudio.playPrologueMovementTransition('desert', 'street', 0.65);
  });
});

test('Prologue wind gusts, M3 goat desert walk, M4 Bode approaching stride & horn headroom safety, and reducedMotion freeze', () => {
  // 1. Organic wind gusts vary naturally over time & freeze calmly under reducedMotion
  const desertGusts = [0, 2.5, 5.5, 9.0, 14.0].map((t) => computePrologueWindGust(t, 'm3_deserto'));
  const uniqueIntensities = new Set(desertGusts.map((g) => g.intensity));
  assert.ok(uniqueIntensities.size >= 3, 'Desert wind intensity should swell and subside organically');
  assert.equal(desertGusts[0].directionX, 1, 'Desert wind blows rightward toward the dunes');
  assert.equal(computePrologueWindGust(4, 'm6_portal_abertura').directionX, -1, 'Rainy street wind blows leftward');

  const calmWind = computePrologueWindGust(8.5, 'm3_deserto', true);
  assert.equal(calmWind.gustPulse, 0);
  assert.equal(calmWind.intensity, 0.42);

  // 2. M3 desert goat walks in solemn discrete 1.3s steps with ZERO cutout rocking/wobble
  assert.equal(PROLOGUE_DESERT_STEP_SEC, 1.3);
  // Stance phase (0.1s..0.55s): completely grounded and still facing the wind
  const m3StanceA = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 0.1, fragmentIndex: 0 });
  const m3StanceB = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 0.55, fragmentIndex: 0 });
  assert.equal(m3StanceA.isStepping, false);
  assert.equal(m3StanceB.isStepping, false);
  assert.equal(m3StanceA.dxPx, m3StanceB.dxPx, 'Goat must stay grounded and still between footsteps');
  assert.equal(m3StanceA.dyPx, m3StanceB.dyPx, 'Goat must not bob up and down while planted');
  assert.equal(m3StanceA.rotateDeg, 0, 'Zero cutout rocking rotation');

  // Step cadence: 1 discrete step every 1.3 seconds
  const m3Step0 = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 0.2, fragmentIndex: 0 });
  const m3Step1 = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 1.4, fragmentIndex: 0 });
  const m3Step2 = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 2.7, fragmentIndex: 0 });
  const m3Step5 = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 6.6, fragmentIndex: 0 });
  const m3Frag2 = computePrologueSubjectMotion('m3_deserto', { elapsedSec: 10.5, fragmentIndex: 1 });

  assert.equal(m3Step0.stepIndex, 0);
  assert.equal(m3Step1.stepIndex, 1);
  assert.equal(m3Step2.stepIndex, 2);
  assert.equal(m3Step5.stepIndex, 5);
  for (const sample of [m3Step0, m3Step1, m3Step2, m3Step5, m3Frag2]) {
    assert.equal(sample.rotateDeg, 0, 'M3 desert goat must never rock/tilt like a meme cutout');
  }
  assert.ok(m3Step5.dxPx > m3Step0.dxPx + 12, `Goat should progress rightward along desert trail (${m3Step0.dxPx} -> ${m3Step5.dxPx})`);
  assert.ok(m3Step5.dyPx < m3Step0.dyPx - 4, `Goat should walk uphill toward distant ruins (${m3Step0.dyPx} -> ${m3Step5.dyPx})`);
  assert.ok(m3Step5.scaleFactor < m3Step0.scaleFactor, 'Goat should subtly recede in perspective as it enters the desert');
  assert.ok(m3Frag2.walkProgress > m3Step5.walkProgress, 'Advancing to fragment 2 should carry the journey further');
  assert.ok(m3Frag2.dxPx > m3Step5.dxPx + 12);
  assert.ok(m3Frag2.scaleFactor < m3Step5.scaleFactor);
  assert.ok(m3Step0.groundAnchorPct !== null);

  // Verify reducedMotion freezes M3 completely
  const m3Frozen = computePrologueSubjectMotion('m3_deserto', {
    elapsedSec: 15,
    fragmentIndex: 1,
    reducedMotion: true,
  });
  assert.equal(m3Frozen.dxPx, 0);
  assert.equal(m3Frozen.dyPx, 0);
  assert.equal(m3Frozen.scaleFactor, 1);
  assert.equal(m3Frozen.rotateDeg, 0);
  assert.equal(m3Frozen.walkProgress, 0);
  assert.equal(m3Frozen.stepIndex, 0);

  // 3. M4 Bode approaching steps strictly preserve horn headroom and zero cutout wobble across all viewports
  const m4 = getPrologueMovementStaging('m4_retorno');
  const criticalTopY = m4.subjectSafety?.criticalTopYPct ?? 3.89;
  const viewports = [
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
  ];
  const pointers = [
    { nx: 0, ny: 0 },
    { nx: -1, ny: -1 },
    { nx: 1, ny: -1 },
    { nx: -1, ny: 1 },
    { nx: 1, ny: 1 },
  ];
  const walkTimes = [0, 2, 6, 15, 30];

  const m4Early = computePrologueSubjectMotion('m4_retorno', { elapsedSec: 0, fragmentIndex: 0 });
  const m4Late = computePrologueSubjectMotion('m4_retorno', { elapsedSec: 18, fragmentIndex: 1 });
  assert.ok(m4Late.scaleFactor > m4Early.scaleFactor, 'Bode should gently approach out of the desert storm');
  assert.equal(m4Early.transformOrigin, '50% 0%');

  for (const t of walkTimes) {
    for (const fragIdx of [0, 1]) {
      const motion = computePrologueSubjectMotion('m4_retorno', { elapsedSec: t, fragmentIndex: fragIdx });
      assert.equal(motion.rotateDeg, 0, 'm4_retorno must never tilt/rock like a cutout');
      assert.equal(motion.dxPx, 0, 'm4_retorno must walk straight forward without sideways wobble');
      assert.ok(motion.scaleFactor <= 1.0, `m4_retorno subject scaleFactor (${motion.scaleFactor}) must stay <= 1.0`);
      assert.ok(motion.dyPx >= 0, `m4_retorno subject dyPx (${motion.dyPx}) must stay >= 0`);

      for (const vp of viewports) {
        for (const ptr of pointers) {
          const layers = computePrologueLayerTransforms('m4_retorno', ptr, { driftSeconds: t });
          // Both midPlaneRef and subjectMotionRef are top-anchored (`50% 0%`), so combined scale multiplies and dy adds cleanly
          const combinedMid = {
            x: layers.midground.x + motion.dxPx * layers.midground.scale,
            y: layers.midground.y + motion.dyPx * layers.midground.scale,
            scale: layers.midground.scale * motion.scaleFactor,
            transformOrigin: layers.midground.transformOrigin,
          };
          const hornTop = projectPaintingPointToStage(
            { xPct: 50, yPct: criticalTopY },
            m4.paintingSize,
            vp,
            m4.objectPosition,
            combinedMid
          );
          assert.ok(
            hornTop.y >= 1,
            `m4_retorno horn clipped during walk at t=${t}s frag=${fragIdx} ${vp.width}x${vp.height} ptr=(${ptr.nx},${ptr.ny}): y=${hornTop.y}`
          );
        }
      }
    }
  }

  // 4. Verify M1 ember & wind specs + M5 gentle fragment dolly
  const m1 = getPrologueMovementStaging('m1_dois_bodes');
  assert.ok(m1.atmosphere.emberStrength > 0.5 && m1.atmosphere.emberOrigin !== null);
  assert.ok(m1.atmosphere.windStreaksStrength > 0.3);

  const m5Frag0 = computePrologueLayerTransforms('m5_cadeira_xicara', { nx: 0, ny: 0 }, { fragmentProgress: 0 });
  const m5Frag1 = computePrologueLayerTransforms('m5_cadeira_xicara', { nx: 0, ny: 0 }, { fragmentProgress: 1 });
  assert.ok(m5Frag1.foreground.scale > m5Frag0.foreground.scale, 'M5 should gently dolly closer as fragments unfold');

  // 5. Wordless café entrance zoom scene: smooth zoom into doorway + swelling rain + safe reducedMotion
  const zoomStart = computePrologueEntranceZoom(0);
  const zoomMid = computePrologueEntranceZoom(PROLOGUE_ENTRANCE_APPROACH_SEC * 0.5);
  const zoomEnd = computePrologueEntranceZoom(PROLOGUE_ENTRANCE_APPROACH_SEC);
  assert.equal(zoomStart.transformOrigin, '26.5% 52.5%');
  assert.equal(zoomStart.scale, 1);
  assert.equal(zoomStart.closingVeilOpacity, 0);
  assert.equal(zoomStart.completed, false);
  assert.ok(zoomMid.scale > zoomStart.scale + 0.15, 'Entrance scene should visibly zoom toward doorway');
  assert.ok(zoomMid.rainBlend > zoomStart.rainBlend + 0.15, 'Rain sound should swell as camera approaches doorway');
  assert.ok(zoomEnd.scale >= 1.38 && zoomEnd.rainBlend >= 1.25);
  assert.equal(zoomEnd.closingVeilOpacity, 1);
  assert.equal(zoomEnd.completed, true);

  const zoomReduced = computePrologueEntranceZoom(1.2, true);
  assert.equal(zoomReduced.scale, 1, 'reducedMotion keeps entrance frame steady without zooming');
  assert.ok(zoomReduced.rainBlend > zoomStart.rainBlend);

  // 6. Headless-safe footstep & rain swell audio calls
  assert.doesNotThrow(() => {
    cafeAudio.playPrologueFootstep('desert_sand', 0.85);
    cafeAudio.playPrologueFootstep('wet_cobble', 0.7);
    cafeAudio.setPrologueRainBlend(1.3, 0.25);
  });
});

test('Prologue per-fragment storyboard succession: every text block reveals a distinct visual stage while preserving separated depth anchor beats and M4 horn headroom', () => {
  // 1. Walk the entire prologue cursor from start to finish and confirm ZERO consecutive duplicate visuals
  let cursor = { movementIndex: 0, fragmentIndex: 0 };
  const visitedKeys: string[] = [];
  for (let guard = 0; guard < 30; guard++) {
    const mov = getPrologueMovement(cursor.movementIndex);
    const resolved = resolvePrologueEffectiveStaging(mov.id, cursor.fragmentIndex);
    visitedKeys.push(resolved.visualKey);
    const next = advancePrologueCursor(cursor);
    if (next.completed) break;
    cursor = next.cursor;
  }

  assert.equal(visitedKeys.length, 12, 'Prologue unfolds across 12 distinct visual-literary beats');
  assert.equal(new Set(visitedKeys).size, 12, 'Every single fragment beat must present its own distinct visual stage');
  for (let i = 1; i < visitedKeys.length; i++) {
    assert.notEqual(visitedKeys[i], visitedKeys[i - 1], 'Consecutive text blocks must never reuse the same static image');
  }

  // 2. Approved separated-layer anchor beats remain intact on their exact narrative beats
  assert.equal(resolvePrologueEffectiveStaging('m1_dois_bodes', 1).fragmentPlate, null);
  assert.equal(resolvePrologueEffectiveStaging('m2_maos_faltas', 0).fragmentPlate, null);
  assert.ok(resolvePrologueEffectiveStaging('m3_deserto', 0).staging.separatedLayers?.midgroundSrc);
  assert.ok(resolvePrologueEffectiveStaging('m4_retorno', 0).staging.separatedLayers?.midgroundSrc);
  assert.ok(resolvePrologueEffectiveStaging('m5_cadeira_xicara', 1).staging.separatedLayers?.windowMaskSrc);

  // 3. All 6 companion storyboard plates are registered & included in eager movement asset preloading
  const companionBeats: Array<[string, number, string]> = [
    ['m1_dois_bodes', 0, ASSETS.prologoM1CascosUmbral],
    ['m1_dois_bodes', 2, ASSETS.prologoM1SorteAltar],
    ['m2_maos_faltas', 1, ASSETS.prologoM2ExpulsaoPortao],
    ['m3_deserto', 1, ASSETS.prologoM3OlhosRetorno],
    ['m4_retorno', 1, ASSETS.prologoM4LimiarPorta],
    ['m5_cadeira_xicara', 0, ASSETS.prologoM5ServindoCafe],
  ];
  for (const [movId, fragIdx, expectedSrc] of companionBeats) {
    const plate = getPrologueFragmentPlate(movId, fragIdx);
    assert.ok(plate, `Expected companion plate on ${movId}[${fragIdx}]`);
    assert.equal(plate!.plateSrc, expectedSrc);
    assert.ok(PROLOGUE_FRAGMENT_PLATES[movId]?.[fragIdx]);
    const preloaded = getPrologueMovementAssetUrls(movId);
    assert.ok(preloaded.includes(expectedSrc), `${movId} preloader must include ${expectedSrc}`);
  }

  // 4. M5 Fragment 0 (pouring coffee) emits rising steam directly from cup rim; M4 Fragment 1 shifts into full rain
  const m5Pour = resolvePrologueEffectiveStaging('m5_cadeira_xicara', 0).staging;
  assert.ok(m5Pour.atmosphere.steamOrigin, 'M5 pouring plate must emit live coffee steam from the cup rim');
  assert.equal(m5Pour.atmosphere.rainZone, 'none');

  const m4Door = resolvePrologueEffectiveStaging('m4_retorno', 1).staging;
  assert.equal(m4Door.objectPosition, '50% 0%');
  assert.equal(m4Door.topScrimStyle, 'gentle');
  assert.equal(m4Door.atmosphere.rainZone, 'full');
  assert.equal(m4Door.atmosphere.groundSandStrength, 0);

  // 5. Verify M4 Fragment 1 Bode horn tips remain 100% unclipped across 1280x720, 1440x900, 1920x1080, 2560x1080
  const viewports = [
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
  ];
  const pointers = [
    { nx: 0, ny: 0 },
    { nx: -1, ny: -1 },
    { nx: 1, ny: -1 },
    { nx: -1, ny: 1 },
    { nx: 1, ny: 1 },
  ];
  const criticalTopY = m4Door.subjectSafety?.criticalTopYPct ?? 5.2;
  for (const vp of viewports) {
    for (const ptr of pointers) {
      const transforms = computePrologueLayerTransforms('m4_retorno', ptr, { stagingOverride: m4Door });
      const hornTop = projectPaintingPointToStage(
        { xPct: 50, yPct: criticalTopY },
        m4Door.paintingSize,
        vp,
        m4Door.objectPosition,
        transforms.midground
      );
      assert.ok(
        hornTop.y >= 1,
        `m4_retorno[1] horn clipped at ${vp.width}x${vp.height} ptr=(${ptr.nx},${ptr.ny}): y=${hornTop.y}`
      );
    }
  }

  // 6. Fragment crossfade timing stays gentle & bounded
  assert.ok(
    PROLOGUE_TRANSITION_TIMING.fragmentCrossfadeMs >= 480 &&
      PROLOGUE_TRANSITION_TIMING.fragmentCrossfadeMs <= PROLOGUE_TRANSITION_TIMING.crossfadeMs
  );

  // 7. Hands-free automatic narrative pacing honors text speed, instant reading time, and scenic breathing room
  const normalShort = computePrologueAutoHoldMs({
    movementId: 'm1_dois_bodes',
    fragmentIndex: 1,
    textLength: 68,
    textSpeed: 'normal',
    immediate: false,
  });
  const slowShort = computePrologueAutoHoldMs({
    movementId: 'm1_dois_bodes',
    fragmentIndex: 1,
    textLength: 68,
    textSpeed: 'slow',
    immediate: false,
  });
  const fastShort = computePrologueAutoHoldMs({
    movementId: 'm1_dois_bodes',
    fragmentIndex: 1,
    textLength: 68,
    textSpeed: 'fast',
    immediate: false,
  });
  const instantLong = computePrologueAutoHoldMs({
    movementId: 'm2_maos_faltas',
    fragmentIndex: 0,
    textLength: 135,
    textSpeed: 'instant',
    immediate: true,
  });
  const desertWalkBeat = computePrologueAutoHoldMs({
    movementId: 'm3_deserto',
    fragmentIndex: 0,
    textLength: 135,
    textSpeed: 'normal',
    immediate: false,
  });
  const titleCardBeat = computePrologueAutoHoldMs({
    movementId: 'm6_portal_abertura',
    fragmentIndex: 0,
    textLength: 82,
    textSpeed: 'normal',
    immediate: false,
  });

  assert.ok(fastShort < normalShort && normalShort < slowShort, 'Hold duration must scale cleanly with textSpeed');
  assert.ok(instantLong >= 6000 && instantLong <= 8800, 'Immediate text reveal must grant comfortable full reading duration');
  assert.ok(desertWalkBeat >= 5000, 'M3 walking desert beat grants extra room for deliberate desert footsteps');
  assert.ok(titleCardBeat >= 4500, 'Portal I title card holds solemnly before entering the wordless entrance zoom');
});

test('Prologue continuous video choreography: all 12 beats execute directed camera motion, eager preloader covers all plates, reducedMotion freezes cleanly, and M4 horn headroom holds across shot playback', () => {
  // 1. Collect all 12 visualKeys from the real prologue cursor and verify every single beat has authored shot choreography
  let cursor = { movementIndex: 0, fragmentIndex: 0 };
  const beatKeys: string[] = [];
  for (let guard = 0; guard < 30; guard++) {
    const mov = getPrologueMovement(cursor.movementIndex);
    const resolved = resolvePrologueEffectiveStaging(mov.id, cursor.fragmentIndex);
    beatKeys.push(resolved.visualKey);
    const next = advancePrologueCursor(cursor);
    if (next.completed) break;
    cursor = next.cursor;
  }
  assert.equal(beatKeys.length, 12);

  for (const key of beatKeys) {
    assert.ok(PROLOGUE_SHOT_CHOREOGRAPHY[key], `Missing film shot choreography for beat ${key}`);
    const s0 = computePrologueShotCamera(key, 0);
    const sMid = computePrologueShotCamera(key, 4.5);
    const sLate = computePrologueShotCamera(key, 9.5);
    const sTail = computePrologueShotCamera(key, 15.0);

    // Meaningful continuous camera motion across the beat (scale OR pan clearly moves)
    const scaleSpan = Math.abs(sLate.scaleDelta - s0.scaleDelta);
    const panSpan = Math.abs(sLate.dxPx - s0.dxPx);
    assert.ok(scaleSpan >= 0.03, `${key}: shot scale travel too weak (${scaleSpan})`);
    assert.ok(panSpan >= 15, `${key}: shot horizontal travel too weak (${panSpan})`);
    assert.notEqual(sMid.dxPx, s0.dxPx, `${key}: shot must be moving by t=4.5s`);
    assert.notEqual(sTail.dxPx, sLate.dxPx, `${key}: shot should retain subtle tail momentum past nominal duration`);

    // Reduced motion returns strictly neutral camera state
    const frozen = computePrologueShotCamera(key, 6.0, true);
    assert.equal(frozen.scaleDelta, 0);
    assert.equal(frozen.dxPx, 0);
    assert.equal(frozen.dyPx, 0);
  }

  // 2. Eager preloader collects all 6 companion plates, separated layers, and rainy street entrance
  const allUrls = getAllPrologueAssetUrls();
  assert.ok(allUrls.length >= 14, `Expected eager preloader to gather all prologue art layers (got ${allUrls.length})`);
  assert.ok(allUrls.includes(ASSETS.prologoM1CascosUmbral));
  assert.ok(allUrls.includes(ASSETS.prologoM4LimiarPorta));
  assert.ok(allUrls.includes(ASSETS.prologoM5ServindoCafe));
  assert.ok(allUrls.includes(ASSETS.ruaChuvosa));

  // 3. M4 horn headroom holds strictly >= 1px across ALL 4 viewports x 5 pointers x shot timestamps on BOTH M4 beats
  const viewports = [
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
  ];
  const pointers = [
    { nx: 0, ny: 0 },
    { nx: -1, ny: -1 },
    { nx: 1, ny: -1 },
    { nx: -1, ny: 1 },
    { nx: 1, ny: 1 },
  ];
  const shotTimes = [0, 3, 6, 10, 14];

  for (const fragIdx of [0, 1] as const) {
    const resolved = resolvePrologueEffectiveStaging('m4_retorno', fragIdx);
    const criticalTopY = resolved.staging.subjectSafety?.criticalTopYPct ?? 3.89;
    for (const t of shotTimes) {
      for (const vp of viewports) {
        for (const ptr of pointers) {
          const layers = computePrologueLayerTransforms('m4_retorno', ptr, {
            driftSeconds: t,
            stagingOverride: resolved.staging,
            visualKey: resolved.visualKey,
            beatElapsedSec: t,
          });
          const motion = computePrologueSubjectMotion('m4_retorno', {
            elapsedSec: t,
            fragmentIndex: fragIdx,
            reducedMotion: Boolean(resolved.fragmentPlate),
          });
          const combinedMid = {
            x: layers.midground.x + motion.dxPx * layers.midground.scale,
            y: layers.midground.y + motion.dyPx * layers.midground.scale,
            scale: layers.midground.scale * motion.scaleFactor,
            transformOrigin: layers.midground.transformOrigin,
          };
          const hornTop = projectPaintingPointToStage(
            { xPct: 50, yPct: criticalTopY },
            resolved.staging.paintingSize,
            vp,
            resolved.staging.objectPosition,
            combinedMid
          );
          assert.ok(
            hornTop.y >= 1,
            `m4_retorno[${fragIdx}] horn clipped during shot choreography at t=${t}s ${vp.width}x${vp.height} ptr=(${ptr.nx},${ptr.ny}): y=${hornTop.y}`
          );
        }
      }
    }
  }
});




