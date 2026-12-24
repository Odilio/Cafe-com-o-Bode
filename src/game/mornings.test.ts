import test from 'node:test';
import assert from 'node:assert/strict';
import { concludeEpisode } from './dramaturgia';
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
  CANONICAL_WORDS_003,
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
  executeSceneAction,
  navigateToPerspective,
  prepareMorningVisitState,
  syncScene002FromTable,
} from './scenes';
import {
  beginNextVisitFromInterval,
  completeFarewellToInterval,
  departCurrentVisit,
  enterHomeReflection,
} from './visitLifecycle';
import { createInitialWorldState, hydrateWorldState } from './storage';
import { WorldState } from './types';

function departAndReturnToNextMorning(w: WorldState): WorldState {
  return beginNextVisitFromInterval(
    enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)))
  );
}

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

function completeMorning002(after001: WorldState): WorldState {
  let w = departAndReturnToNextMorning(after001);
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'perguntar_mascara_luz_002').world;
  w = advanceEncounter002(w, 'erguer_pano_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;
  w = advanceEncounter002(w, 'retirar_pano_002').world;
  w = advanceEncounter002(w, 'observar_contraste_002').world;
  w = advanceEncounter002(w, 'permanecer_manha_002').world;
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

  // Cannot bypass Farewell + Interval directly via advanceCampaignToNextEpisode
  assert.equal(advanceCampaignToNextEpisode(backSala).dramaturgia.activeEpisodeId, '001');

  // Explicit Farewell -> Interval -> Voluntary return into Morning 002 preserves preferences & cellar door vestige
  const w002 = departAndReturnToNextMorning(backSala);
  assert.equal(w002.dramaturgia.activeEpisodeId, '002');
  assert.equal(w002.perspective, 'sala');
  assert.equal(w002.visit.phase, 'active');
  assert.equal(w002.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(w002.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(w002.encounter002.stepId, 'm002_chegada');
  // Bode starts Morning 002 polishing the silver spoon!
  assert.equal(w002.encounter002.bodePose, 'manipular_objeto');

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

test('Morning 002 (A Máscara da Luz): full canonical flow, cloth removal restores glare while preserving stain, canonical line & lamp flicker', () => {
  const w001Done = completeMorning001(false);
  let w = departAndReturnToNextMorning(w001Done);
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  assert.equal(w.encounter002.bodePose, 'manipular_objeto');
  assert.equal(w.encounter002.clothPosition, 'table');
  assert.equal(w.encounter002.affectedLightSource, 'none');
  assert.equal(w.dramaturgia.sceneRuntime.scene002GlareActive, true);

  // Step 1 -> Step 2: Observe coffee & harsh white lamp; human question on light as mask is present
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  assert.equal(w.encounter002.stepId, 'm002_luz_excessiva');
  assert.ok(
    getEncounter002Step(w).choices.some((c) => c.id === 'perguntar_mascara_luz_002')
  );

  // Step 2 -> Step 3: Ask about light as mask / inspect spoon
  const askRes = advanceEncounter002(w, 'perguntar_mascara_luz_002');
  assert.equal(askRes.audioCue, 'silver');
  w = askRes.world;
  assert.equal(w.encounter002.stepId, 'm002_explorar_colher');
  assert.equal(w.encounter002.spoonObserved, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Step 3 -> Step 4: Partial cloth filter over overhead lamp (Item 34: NEVER silently rotates spoon!)
  const spoonAngleBeforeCloth = w.tableObjects.colher.angle;
  const filtered = advanceEncounter002(w, 'erguer_pano_002');
  assert.equal(filtered.changed, true);
  assert.equal(filtered.audioCue, 'cloth');
  w = filtered.world;
  assert.equal(w.tableObjects.colher.angle, spoonAngleBeforeCloth);
  assert.equal(w.encounter002.clothOnLamp, true);
  assert.equal(w.encounter002.clothPosition, 'lamp');
  assert.equal(w.encounter002.affectedLightSource, 'overhead_lamp');
  assert.equal(w.encounter002.hadFilteredLamp, true);
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(w.encounter002.stepId, 'm002_explorar_colher');
  // Tilting the spoon out of direct glare completes optical legibility cleanly (NEVER auto-concludes 002!)
  const tilted = advanceEncounter002(w, 'girar_colher_002');
  assert.equal(tilted.changed, true);
  w = tilted.world;
  assert.equal(w.encounter002.stepId, 'm002_filtrar_luz');
  assert.equal(w.encounter002.reflectionSmileState, 'softened');
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Step 4 -> Step 5: Removing cloth from lamp restores PRESENT harsh glare while keeping stain & hadFilteredLamp!
  const removed = advanceEncounter002(w, 'retirar_pano_002');
  assert.equal(removed.changed, true);
  w = removed.world;
  assert.equal(w.encounter002.stepId, 'm002_pano_retirado');
  assert.equal(w.encounter002.clothOnLamp, false);
  assert.equal(w.encounter002.clothPosition, 'table');
  assert.equal(w.encounter002.clothReturnedToTable, true);
  assert.equal(w.encounter002.hadFilteredLamp, true);
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  assert.ok(w.encounter002.lampHarshness >= 0.9);
  assert.equal(w.dramaturgia.sceneRuntime.scene002GlareActive, true);

  // Canonical line about true vs false light is spoken here
  const removedStep = getEncounter002Step(w);
  assert.ok(
    removedStep.lines.some((line) =>
      line.includes('A luz verdadeira deixa você mais inteiro. A falsa deixa você mais aceitável.')
    )
  );
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Step 5 -> Step 6: Overhead lamp flickers and reflection loses forced smile
  const flickered = advanceEncounter002(w, 'observar_contraste_002');
  assert.equal(flickered.audioCue, 'lamp_flicker');
  w = flickered.world;
  assert.equal(w.encounter002.stepId, 'm002_comparacao');
  assert.equal(w.encounter002.lampFlickered, true);
  assert.equal(w.encounter002.reflectionSmileState, 'settled_true');
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), false);

  // Step 6 -> Step 7: Closes cleanly into lingering without jumping to 003
  w = advanceEncounter002(w, 'permanecer_manha_002').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), true);
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  assert.equal(w.encounter002.stepId, 'm002_silencio_livre');
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(w.visit.phase, 'lingering');
  assert.equal(navigateToPerspective(w, 'mesa').dramaturgia.activeEpisodeId, '002');
});

test('Morning 002 early spoon & cloth initiatives are recognized WITHOUT skipping m002_chegada/m002_luz_excessiva, and candle blocking NEVER filters overhead white lamp', () => {
  let w002 = departAndReturnToNextMorning(completeMorning001());
  assert.equal(w002.encounter002.stepId, 'm002_chegada');

  // Early spoon rotation MUST NOT skip m002_chegada!
  const spun = rotateSpoonIn002(w002, 32);
  assert.equal(spun.changed, true);
  assert.equal(spun.audioCue, 'silver');
  w002 = spun.world;
  assert.equal(w002.encounter002.stepId, 'm002_chegada');
  assert.equal(w002.encounter002.spoonObserved, true);
  assert.equal(w002.encounter002.earlySpoonTouched, true);

  // Early cloth toggle MUST NOT skip m002_chegada!
  const earlyCloth = toggleClothFilterIn002(w002, false);
  assert.equal(earlyCloth.changed, true);
  w002 = earlyCloth.world;
  assert.equal(w002.encounter002.stepId, 'm002_chegada');
  assert.equal(w002.encounter002.clothOnLamp, true);
  assert.equal(w002.encounter002.earlyClothTouched, true);

  // Verify no softlock when continuing with cloth already on lamp
  w002 = advanceEncounter002(w002, 'olhar_mesa_002').world;
  w002 = advanceEncounter002(w002, 'perguntar_mascara_luz_002').world;
  assert.equal(w002.encounter002.stepId, 'm002_explorar_colher');
  w002 = advanceEncounter002(w002, 'observar_luz_filtrada_002').world;
  assert.equal(w002.encounter002.stepId, 'm002_filtrar_luz');

  // Candle blocking in Mesa Viva MUST NOT count as filtering 002's white overhead lamp!
  const fresh002 = departAndReturnToNextMorning(completeMorning001());
  const candleBlockedWorld: WorldState = {
    ...fresh002,
    tableObjects: {
      ...fresh002.tableObjects,
      vela: { ...fresh002.tableObjects.vela, x: 200, y: 300, active: true },
      pano: { ...fresh002.tableObjects.pano, x: 300, y: 300, active: true },
      xicara: { ...fresh002.tableObjects.xicara, x: 400, y: 300 },
    },
  };
  const syncRes = syncScene002FromTable(candleBlockedWorld);
  assert.ok(syncRes);
  assert.equal(syncRes.applied, false);
  assert.equal(syncRes.world.encounter002.clothOnLamp, false);
  assert.equal(syncRes.world.dramaturgia.sceneRuntime.scene002GlareFiltered, false);
  assert.equal(syncRes.world.encounter002.stepId, 'm002_chegada');
});

test('Morning 003 (O Nome no Escuro): 6 canonical words (zero Calma/Ordem), persisted written->erased->reappeared, dry crack, tabletop jar uncork, real fill loss + leak vestige, crack touch never labels, explicit Medo utterance, room breathes & door sharpens', () => {
  const w002Done = completeMorning002(completeMorning001(false));
  let w = departAndReturnToNextMorning(w002Done);
  assert.equal(w.dramaturgia.activeEpisodeId, '003');
  assert.equal(w.perspective, 'sala');
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(w.encounter003.cupLeaking, false);
  assert.equal(w.encounter003.chalkWord, '');

  // Early crack touch BEFORE resistance MUST stay dry (zero leak, zero step skip, zero label!)
  const earlyCrack = touchCrackIn003(w);
  assert.equal(earlyCrack.changed, true);
  w = earlyCrack.world;
  assert.equal(w.encounter003.stepId, 'm003_chegada');
  assert.equal(w.encounter003.cupLeaking, false);
  assert.equal(w.encounter003.crackNoticedEarly, true);
  assert.equal(w.encounter003.labelWrittenByBode, false);

  // Early jar touch BEFORE 6 words MUST NOT skip m003_chegada or m003_quadro_palavras!
  const earlyJar = openJarIn003(w, 'cinza_umida');
  assert.equal(earlyJar.changed, true);
  assert.equal(earlyJar.audioCue, 'cork');
  w = earlyJar.world;
  assert.equal(w.encounter003.stepId, 'm003_chegada');
  assert.equal(w.encounter003.earlyJarOpened, true);

  // Step 1 -> Step 2a: 6 canonical words written (persisted 'written' stage first, ZERO Calma / Ordem)
  const boardRes = advanceEncounter003(w, 'notar_quadro_003');
  assert.equal(boardRes.audioCue, 'chalk');
  w = boardRes.world;
  assert.equal(w.encounter003.stepId, 'm003_quadro_palavras');
  assert.equal(w.encounter003.chalkBoardStage, 'written');
  assert.deepEqual(w.encounter003.chalkWordsWritten, [...CANONICAL_WORDS_003]);
  assert.equal(w.encounter003.chalkWordsErased, false);

  // Step 2a -> Step 2b: Felt eraser sweeps the 6 words (persisted 'erased' stage)
  const eraseRes = advanceEncounter003(w, 'apagar_quadro_003');
  assert.equal(eraseRes.audioCue, 'chalk');
  w = eraseRes.world;
  assert.equal(w.encounter003.stepId, 'm003_quadro_palavras');
  assert.equal(w.encounter003.chalkBoardStage, 'erased');
  assert.equal(w.encounter003.chalkWordsErased, true);
  const allBoardText = [
    ...w.encounter003.chalkWordsWritten,
    ...w.encounter003.chalkErasedWords,
    getEncounter003Step(w).lines.join(' '),
  ].join(' ');
  assert.equal(allBoardText.includes('Calma'), false);
  assert.equal(allBoardText.includes('Ordem'), false);

  // Step 2 -> Step 3: Bode says "Para ver qual delas volta sozinha." & cracked cup is noticed DRY
  w = advanceEncounter003(w, 'perguntar_apagar_003').world;
  assert.equal(w.encounter003.stepId, 'm003_volta_sozinha');
  assert.equal(w.encounter003.cupLeaking, false);
  assert.ok(
    getEncounter003Step(w).lines.some((line) => line.includes('Para ver qual delas volta sozinha.'))
  );

  // Step 3 -> Step 4: Bode offers dark apothecary jar materially onto oak table
  const offerJar = advanceEncounter003(w, 'perguntar_rachadura_003');
  assert.equal(offerJar.audioCue, 'glass');
  w = offerJar.world;
  assert.equal(w.encounter003.stepId, 'm003_frascos_prateleira');
  assert.equal(w.encounter003.jarOfferedOnTable, true);

  // Step 4 -> Step 5: Direct tabletop uncork opens dark jar & reveals "Medo" without fabricating dialogue jump; observing advances cleanly
  const uncorked = openJarIn003(w, 'medo_escuro');
  assert.equal(uncorked.audioCue, 'cork');
  w = uncorked.world;
  assert.equal(w.encounter003.stepId, 'm003_frascos_prateleira');
  assert.equal(w.encounter003.chalkWord, 'Medo');
  assert.equal(w.encounter003.medoReappeared, true);
  w = advanceEncounter003(w, 'observar_medo_quadro_003').world;
  assert.equal(w.encounter003.stepId, 'm003_medo_reaparece');
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), false);

  // Step 5 -> Step 6: Protagonist calls it "cansaço" -> extraordinary leak with REAL fill loss & coffeeRings vestige!
  const fillBeforeLeak = w.tableObjects.xicara.fill;
  const ringsBeforeLeak = w.coffeeRings.length;
  const resisted = advanceEncounter003(w, 'resistir_nome_003');
  assert.equal(resisted.audioCue, 'crack');
  w = resisted.world;
  assert.equal(w.encounter003.stepId, 'm003_resistencia_xicara');
  assert.equal(w.encounter003.resistanceSpoken, true);
  assert.equal(w.encounter003.cupLeaking, true);
  assert.equal(w.encounter003.leakDropCreated, true);
  assert.ok(w.tableObjects.xicara.fill < fillBeforeLeak);
  assert.equal(w.coffeeRings.length, ringsBeforeLeak + 1);

  // Touching the crack during leak MUST NEVER write the label or skip speaking "Medo"!
  const touchedLeak = touchCrackIn003(w);
  assert.equal(touchedLeak.changed, true);
  w = touchedLeak.world;
  assert.equal(w.encounter003.stepId, 'm003_resistencia_xicara');
  assert.equal(w.encounter003.labelWrittenByBode, false);
  assert.equal(w.encounter003.medoSpokenByProtagonist, false);

  // Step 6 -> Step 7: Protagonist EXPLICITLY speaks "— Medo." -> café breathes & cellar door sharpens
  w = advanceEncounter003(w, 'dizer_medo_003').world;
  assert.equal(w.encounter003.stepId, 'm003_nome_dito');
  assert.equal(w.encounter003.medoSpokenByProtagonist, true);
  assert.equal(w.encounter003.cafeBreathed, true);
  assert.equal(w.encounter003.cupLeaking, false);
  assert.ok(w.narrativeObjects.porta_porao.properties.includes('nitida_003'));
  assert.ok(
    getEncounter003Step(w).lines.some((line) =>
      line.includes('Então alguma coisa em você vai parar de usar máscara para ser ouvida.')
    )
  );

  // Step 7 -> Step 8: Bode writes handwritten "Medo" label on kraft paper
  w = advanceEncounter003(w, 'acompanhar_rotulo_003').world;
  assert.equal(w.encounter003.stepId, 'm003_rotulo_medo');
  assert.equal(w.encounter003.labelWrittenByBode, true);
  assert.equal(w.dramaturgia.medoLabeled, true);

  // Step 8 -> Step 9: Returning jar to shelf concludes 003 into lingering
  w = advanceEncounter003(w, 'fixar_frasco_prateleira_003').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(w.dramaturgia.medoLabeled, true);
  assert.equal(w.encounter003.jarPlacedOnShelf, true);
  assert.equal(w.encounter003.stepId, 'm003_silencio_livre');
  assert.equal(w.visit.phase, 'lingering');
});

test('Event authority: concludeEpisode refuses to fabricate realized 001/002/003 without lived events & executeSceneAction rejects inactive 001-003 mutations', () => {
  const fresh = enterCafeIntoEncounter001(createInitialWorldState()).world;

  // Cannot mark 001/002/003 realized when their lived events never occurred
  const fake001 = concludeEpisode(fresh, '001', { outcomeMode: 'realized' });
  assert.equal(fake001.dramaturgia.completedEpisodes.includes('001'), false);

  const fake002 = concludeEpisode(fresh, '002', { outcomeMode: 'realized' });
  assert.equal(fake002.dramaturgia.completedEpisodes.includes('002'), false);

  const fake003 = concludeEpisode(fresh, '003', { outcomeMode: 'realized' });
  assert.equal(fake003.dramaturgia.completedEpisodes.includes('003'), false);

  // Inactive-episode scene actions on 002/003 MUST be rejected while 001 is active
  const cross002 = executeSceneAction(fresh, '002', 'filter_glare_002');
  assert.equal(cross002.applied, false);
  assert.equal(cross002.world.dramaturgia.sceneRuntime.scene002GlareFiltered, false);

  const cross003 = executeSceneAction(fresh, '003', 'open_jar_003', 'medo_escuro');
  assert.equal(cross003.applied, false);
  assert.equal(cross003.world.dramaturgia.sceneRuntime.scene003OpenedJars.length, 0);
});

test('Isolated 014 (A Marca na Xícara): free rotation NEVER auto-concludes or lowers coffee; decision precedes explicit sip', () => {
  const base = createInitialWorldState();
  let w = prepareMorningVisitState(base, '014');
  const initialFill = w.tableObjects.xicara.fill;
  assert.ok(initialFill >= 0.8);

  w = advanceEncounter014(w, 'iniciar_exame_014').world;
  assert.equal(w.encounter014.stepId, 'm014_examinar_porcelana');

  const earlySip = sipCupIn014(w);
  assert.equal(earlySip.changed, false);
  assert.equal(earlySip.world.tableObjects.xicara.fill, initialFill);

  for (let i = 0; i < 6; i++) {
    w = rotateCupIn014(w, 32).world;
  }
  assert.equal(w.encounter014.markExamined, true);
  assert.equal(w.encounter014.intactRimFound, true);
  assert.equal(w.encounter014.orientationDecision, 'none');
  assert.equal(w.dramaturgia.completedEpisodes.includes('014'), false);
  assert.equal(w.tableObjects.xicara.fill, initialFill);

  w = advanceEncounter014(w, 'passar_decisao_014').world;
  w = advanceEncounter014(w, 'decidir_borda_intacta_014').world;
  assert.equal(w.encounter014.orientationDecision, 'intact_rim');
  assert.equal(w.encounter014.stepId, 'm014_gesto_beber');
  assert.equal(w.dramaturgia.completedEpisodes.includes('014'), false);
  assert.equal(w.tableObjects.xicara.fill, initialFill);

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

test('Hydration preserves consolidated 002/003 state, migrates legacy Calma/Ordem saves, and produces ZERO duplicate history entries', () => {
  const w001Done = completeMorning001(true);
  let w002 = departAndReturnToNextMorning(w001Done);
  w002 = rotateSpoonIn002(w002, 25).world;
  w002 = rotateSpoonIn002(w002, 25).world;
  w002 = toggleClothFilterIn002(w002, false).world;
  w002 = toggleClothFilterIn002(w002, false).world;
  w002 = toggleClothFilterIn002(w002, false).world;

  const spoonHistory = w002.narrativeObjects.colher_prata.history.map(
    (h) => `${h.episodeId}:${h.event}`
  );
  assert.equal(spoonHistory.length, new Set(spoonHistory).size);
  const clothHistory = w002.narrativeObjects.pano_bordo.history.map(
    (h) => `${h.episodeId}:${h.event}`
  );
  assert.equal(clothHistory.length, new Set(clothHistory).size);

  // Round-trip save hydration preserves preferences, new 002 fields, and cleans legacy 003 Calma/Ordem
  const rawLegacy = JSON.parse(JSON.stringify(w002)) as Partial<WorldState>;
  rawLegacy.encounter003 = {
    ...w002.encounter003,
    chalkWord: 'Calma',
    chalkErasedWords: ['Calma', 'Ordem'],
  };
  const hydrated = hydrateWorldState(rawLegacy);
  assert.equal(hydrated.dramaturgia.activeEpisodeId, '002');
  assert.equal(hydrated.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(hydrated.encounter002.spoonRotationCount, 2);
  assert.equal(hydrated.encounter002.hadFilteredLamp, true);
  assert.equal(hydrated.dramaturgia.sceneRuntime.clothStained, true);
  assert.equal(hydrated.encounter003.chalkWord, '');
  assert.equal(hydrated.encounter003.chalkErasedWords.includes('Calma'), false);
  assert.equal(hydrated.encounter003.chalkErasedWords.includes('Ordem'), false);
});
