import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEpisodeAction,
  concludeEpisode,
  enterEpisode,
  EPISODE_ORDER,
  EPISODES,
  getEpisode,
  getNextEpisodeId,
  getThermometerTempC,
  HOUSE_RULES_019,
  isEpisodeSatisfiedByWorld,
  PORTALS,
  RUPTURA1_OBJECTS,
} from './dramaturgia';
import {
  advanceCampaignToNextEpisode,
  advanceContemplativeScene,
  beginContemplativeScene,
  completeArrivalFromRain,
  executeSceneAction,
  getContemplativeBeats,
  navigateToPerspective,
} from './scenes';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
} from './encounter001';
import { advanceEncounter002, advanceEncounter003 } from './mornings';
import { advancePortal1Morning } from './morningsPortal1';
import {
  beginNextVisitFromInterval,
  completeFarewellToInterval,
  departCurrentVisit,
  enterHomeReflection,
} from './visitLifecycle';
import { createCoffeeDrink, evaluateTableSimulation } from './simulation';
import { createInitialWorldState } from './storage';

test('Livro I — Nigredo covers 3 Portais, 36 Xícaras and 2 Rupturas in exact canonical order', () => {
  assert.equal(PORTALS.length, 3);
  assert.equal(EPISODES.length, 38);
  assert.equal(EPISODE_ORDER.length, 38);
  assert.equal(EPISODE_ORDER[0], '001');
  assert.equal(EPISODE_ORDER[16], '017');
  assert.equal(EPISODE_ORDER[17], 'ruptura_1');
  assert.equal(EPISODE_ORDER[18], '018');
  assert.equal(EPISODE_ORDER[34], '034');
  assert.equal(EPISODE_ORDER[35], 'ruptura_2');
  assert.equal(EPISODE_ORDER[36], '035');
  assert.equal(EPISODE_ORDER[37], '036');
  assert.equal(getNextEpisodeId('017'), 'ruptura_1');
  assert.equal(getNextEpisodeId('ruptura_1'), '018');
  assert.equal(getNextEpisodeId('034'), 'ruptura_2');
  assert.equal(getNextEpisodeId('ruptura_2'), '035');
  assert.equal(getNextEpisodeId('036'), null);
});

test('Canonical quotes and seals match the Dramaturgia Jogável script', () => {
  assert.equal(
    getEpisode('001').originalQuote,
    'Sou aquilo que você aprendeu a temer antes de conhecer.'
  );
  assert.equal(
    getEpisode('ruptura_1').seal,
    'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.'
  );
  assert.equal(
    getEpisode('019').originalQuote,
    'Toda regra que não pode ser revista talvez já tenha deixado de servir à vida.'
  );
  assert.equal(
    getEpisode('ruptura_2').seal,
    'Não é a sala que desaba quando a mesa muda. É o rei pequeno que morava na sua planta baixa.'
  );
  assert.equal(getEpisode('035').originalQuote, 'Pressentimento não é ordem.');
  assert.equal(getEpisode('036').originalQuote, 'Você confundiu prova com permissão.');
});

test('Initial world state starts empty and unspoiled: empty cup, no rings, Helena absent, jars gated', () => {
  const w = createInitialWorldState();
  assert.equal(w.tableObjects.xicara.fill, 0);
  assert.equal(w.tableObjects.xicara.heat, 0);
  assert.equal(w.tableObjects.xicara.active, false);
  assert.equal(w.coffeeRings.length, 0);
  assert.equal(w.jardineiraArrived, false);
  assert.equal(w.dramaturgia.sceneRuntime.cellarDoorDiscovered, false);
  assert.equal(w.narrativeObjects.frasco_medo.present, false);
  assert.equal(w.narrativeObjects.cadeira_vazia.present, false);
  assert.equal(w.narrativeObjects.planta_helena.present, false);
  assert.ok(w.narrativeObjects.xicara_primeira.properties.includes('vazia'));
});

test('Executable Scene Engine enforces preconditions and NEVER retroactively fabricates unhappened events', () => {
  const w = completeArrivalFromRain(createInitialWorldState());

  // Cannot observe steam stairs on an empty cup
  const noCoffee = executeSceneAction(w, '001', 'observe_steam_stairs');
  assert.equal(noCoffee.applied, false);
  assert.equal(noCoffee.world.dramaturgia.sceneRuntime.scene001SteamStairsObserved, false);

  // Cannot discover cellar door before seeing steam stairs
  const earlyDoor = executeSceneAction(w, '001', 'discover_cellar_door');
  assert.equal(earlyDoor.applied, false);
  assert.equal(earlyDoor.world.dramaturgia.sceneRuntime.cellarDoorDiscovered, false);

  // Calling applyEpisodeAction('001', 'primary') without prerequisites MUST NOT fabricate completion
  const fabricated001 = applyEpisodeAction(w, '001', 'primary');
  assert.equal(fabricated001.dramaturgia.completedEpisodes.includes('001'), false);
  assert.equal(fabricated001.dramaturgia.sceneRuntime.cellarDoorDiscovered, false);

  // Scene 002: cannot compare reflections before filtering glare
  const w002 = enterEpisode(w, '002');
  const earlyCompare = executeSceneAction(w002, '002', 'compare_reflections_002');
  assert.equal(earlyCompare.applied, false);
  assert.equal(earlyCompare.world.dramaturgia.completedEpisodes.includes('002'), false);

  // Scene 003: cannot label Medo jar before uncapping it
  const w003 = enterEpisode(w, '003');
  const earlyLabel = executeSceneAction(w003, '003', 'label_medo_jar_003');
  assert.equal(earlyLabel.applied, false);
  assert.equal(earlyLabel.world.dramaturgia.medoLabeled, false);

  // Scene 005: cannot choose sweetener before wiping spilled sugar & erasing chalkboard "Sim"
  const w005 = enterEpisode(w, '005');
  const earlySweet = executeSceneAction(w005, '005', 'choose_sweetener_005', 'pure');
  assert.equal(earlySweet.applied, false);
  assert.equal(earlySweet.world.dramaturgia.completedEpisodes.includes('005'), false);

  // Scene 006: cannot hold cup with both hands before rotating cup & aligning mirror
  const w006 = enterEpisode(w, '006');
  const earlyHold = executeSceneAction(w006, '006', 'hold_cup_both_hands_006');
  assert.equal(earlyHold.applied, false);
  assert.equal(earlyHold.world.dramaturgia.completedEpisodes.includes('006'), false);

  // Scene 007: cannot approach cellar door before uncovering dark steam & picking up rusty key
  const w007 = enterEpisode(w, '007');
  const earlyApproach = executeSceneAction(w007, '007', 'approach_cellar_door_007');
  assert.equal(earlyApproach.applied, false);
  const earlyResolve = executeSceneAction(w007, '007', 'resolve_cellar_door_007', 'turned_latch');
  assert.equal(earlyResolve.applied, false);
  assert.equal(earlyResolve.world.dramaturgia.completedEpisodes.includes('007'), false);
});

test('Full lived progression 001 -> 002 -> 003 -> 004 -> 005 -> 006 -> 007 with centralized navigation and persistent narrativeObjects', () => {
  // 001 — Real lived encounter from rain threshold to cellar door discovery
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
  assert.ok(w.tableObjects.xicara.fill > 0.2);
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'realized');
  assert.equal(w.narrativeObjects.porta_porao.present, true);

  // Changing perspective after concluding 001 MUST NOT auto-advance; explicit Farewell + Interval enters 002
  w = navigateToPerspective(w, 'mesa');
  assert.equal(w.dramaturgia.activeEpisodeId, '001');
  assert.equal(
    advanceCampaignToNextEpisode(w).dramaturgia.activeEpisodeId,
    '001',
    'Direct advance without Farewell + Interval is blocked for 001'
  );
  w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w))));
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  assert.equal(w.dramaturgia.sceneRuntime.scene002GlareActive, true);
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'perguntar_mascara_luz_002').world;
  w = advanceEncounter002(w, 'erguer_pano_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;
  assert.equal(w.dramaturgia.sceneRuntime.clothStained, true);
  w = advanceEncounter002(w, 'retirar_pano_002').world;
  w = advanceEncounter002(w, 'observar_contraste_002').world;
  w = advanceEncounter002(w, 'permanecer_manha_002').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), true);

  // Explicit Farewell + Interval + Home enters 003 (perspective switch stays in 002 lingering)
  w = navigateToPerspective(w, 'bancada');
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w))));
  assert.equal(w.dramaturgia.activeEpisodeId, '003');
  assert.equal(w.narrativeObjects.frasco_medo.present, true);
  w = advanceEncounter003(w, 'notar_quadro_003').world;
  w = advanceEncounter003(w, 'apagar_quadro_003').world;
  w = advanceEncounter003(w, 'perguntar_apagar_003').world;
  w = advanceEncounter003(w, 'perguntar_rachadura_003').world;
  w = advanceEncounter003(w, 'abrir_frasco_escuro_003').world;
  assert.equal(w.dramaturgia.sceneRuntime.scene003ChalkMedoVisible, true);
  w = advanceEncounter003(w, 'resistir_nome_003').world;
  w = advanceEncounter003(w, 'dizer_medo_003').world;
  w = advanceEncounter003(w, 'acompanhar_rotulo_003').world;
  w = advanceEncounter003(w, 'fixar_frasco_prateleira_003').world;
  assert.equal(w.dramaturgia.medoLabeled, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  assert.ok(w.narrativeObjects.frasco_medo.properties.includes('rotulado_medo'));

  // Explicit Farewell + Interval + Home continues campaign past 003 into 004 (shared seated morning + visit lifecycle)
  w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w))));
  assert.equal(w.dramaturgia.activeEpisodeId, '004');
  assert.equal(w.narrativeObjects.xicara_segunda.present, true);
  w = advancePortal1Morning(w, '004', 'notar_duas_xicaras_004').world;
  w = advancePortal1Morning(w, '004', 'olhar_segunda_xicara_004').world;
  w = advancePortal1Morning(w, '004', 'inclinar_mais_004').world;
  w = advancePortal1Morning(w, '004', 'olhar_traco_proprio_004').world;
  assert.equal(w.dramaturgia.sceneRuntime.scene004CatArrived, true);
  w = advancePortal1Morning(w, '004', 'comparar_duas_xicaras_004').world;
  w = advancePortal1Morning(w, '004', 'encerrar_conversa_004').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('004'), true);

  // Visit departure + return 004 -> 005
  w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w))));
  assert.equal(w.dramaturgia.activeEpisodeId, '005');
  assert.equal(w.jardineiraArrived, true, 'Helena enters organically once campaign moves past 004');
  w = advancePortal1Morning(w, '005', 'tentar_limpar_acucar_005').world;
  w = advancePortal1Morning(w, '005', 'olhar_quadro_sim_005').world;
  w = advancePortal1Morning(w, '005', 'apagar_linha_menor_005').world;
  w = advancePortal1Morning(w, '005', 'apagar_sim_005').world;
  w = advancePortal1Morning(w, '005', 'escolher_puro_005').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('005'), true);
  assert.equal(w.dramaturgia.sceneRuntime.scene005SweetenerChoice, 'pure');
  assert.equal(w.portal1.sugarCleaned, false, '005 sugar MUST stay sticky rather than magically clean');

  // Visit departure + return 005 -> 006
  w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w))));
  assert.equal(w.dramaturgia.activeEpisodeId, '006');
  w = advancePortal1Morning(w, '006', 'observar_xicara_espelho_006').world;
  w = advancePortal1Morning(w, '006', 'acompanhar_giro_porcelana_006').world;
  w = advancePortal1Morning(w, '006', 'acompanhar_espelho_006').world;
  w = advancePortal1Morning(w, '006', 'aproximar_maos_006').world;
  w = advancePortal1Morning(w, '006', 'segurar_duas_maos_006').world;
  w = advancePortal1Morning(w, '006', 'sentir_calor_real_006').world;
  w = advancePortal1Morning(w, '006', 'encerrar_conversa_006').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('006'), true);
  assert.equal(w.dramaturgia.sceneRuntime.scene006HairlineCrackHeard, true);
  assert.equal(w.narrativeObjects.xicara_rachada.present, true);

  // Visit departure + return 006 -> 007
  w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w))));
  assert.equal(w.dramaturgia.activeEpisodeId, '007');
  assert.equal(w.narrativeObjects.tampa_preta.present, true);
  w = advancePortal1Morning(w, '007', 'destampar_xicara_007').world;
  w = advancePortal1Morning(w, '007', 'receber_chave_007').world;
  w = advancePortal1Morning(w, '007', 'caminhar_limiar_007').world;
  w = advancePortal1Morning(w, '007', 'reconhecer_limiar_007').world;
  w = advancePortal1Morning(w, '007', 'testar_trinco_007').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('007'), true);
  assert.equal(w.dramaturgia.sceneRuntime.scene007DoorOutcome, 'turned_latch');
  // Chronological object history must accumulate meaningfully
  assert.ok(w.narrativeObjects.porta_porao.history.length >= 2);
});

test('Unified conclusion transformation: organic and explicit paths produce identical world state for 022', () => {
  const wBase = enterEpisode(createInitialWorldState(), '022');
  assert.equal(wBase.dramaturgia.napkinUnfolded, false);

  // Organic path via unified concludeEpisode
  const wOrganic = concludeEpisode(wBase, '022', { outcomeMode: 'realized' });
  // Explicit path via applyEpisodeAction
  const wExplicit = applyEpisodeAction(wBase, '022', 'primary');

  assert.equal(wOrganic.dramaturgia.napkinUnfolded, true);
  assert.equal(wExplicit.dramaturgia.napkinUnfolded, true);
  assert.equal(wOrganic.tableObjects.pano.active, true);
  assert.equal(wExplicit.tableObjects.pano.active, true);
  assert.ok(wOrganic.narrativeObjects.guardanapo_pequeno.properties.includes('desdobrado'));
  assert.ok(wExplicit.narrativeObjects.guardanapo_pequeno.properties.includes('desdobrado'));
});

test('Unified contemplative participation enforces authorization, steps real 001–010 dramaturgy without summary skips, and preserves 014 & rupture beats', () => {
  // 001–010 no longer duplicate dramaturgy in separate summary contemplativeBeats
  for (const id of ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010'] as const) {
    assert.equal(getContemplativeBeats(id).length, 0, `${id} should use unified encounter instead of summary beats`);
  }
  // 014 and ruptures preserve their beat-based contemplative vignettes intact
  const beats014 = getContemplativeBeats('014');
  assert.ok(beats014.length >= 3);
  assert.ok(beats014.every((b) => Boolean(b.actor) && Boolean(b.text)));
  assert.ok(getContemplativeBeats('ruptura_2').length >= 2);

  // Unauthorized jump from initial 001 straight to 003 MUST be rejected without mutating activeEpisodeId
  const blocked003 = beginContemplativeScene(createInitialWorldState(), '003');
  assert.equal(blocked003.applied, false);
  assert.equal(blocked003.world.dramaturgia.activeEpisodeId, '001');
  assert.equal(blocked003.world.dramaturgia.sceneRuntime.contemplativeActive, false);

  // Verify unified contemplative 001 starts at mov1_rua (never skipping arrival), pauses at personal coffee decision,
  // and after player decision manifests steam stairs and discovers cellar door
  let w1 = beginContemplativeScene(createInitialWorldState(), '001').world;
  assert.equal(w1.encounter001.stepId, 'mov1_rua');
  assert.equal(w1.dramaturgia.sceneRuntime.arrivedFromRain, false);
  w1 = advanceContemplativeScene(w1).world;
  assert.equal(w1.encounter001.stepId, 'mov2_limiar');
  assert.equal(w1.dramaturgia.sceneRuntime.arrivedFromRain, true);
  let pausedForCoffeeDecision = false;
  for (let i = 0; i < 30 && w1.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(w1);
    w1 = res.world;
    if (res.awaitingDecision) {
      pausedForCoffeeDecision = true;
      w1 = advanceEncounter001(w1, 'aceitar_cafe').world;
    }
  }
  assert.equal(pausedForCoffeeDecision, true, 'Contemplative 001 MUST pause for player coffee decision');
  assert.equal(w1.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.ok(w1.tableObjects.xicara.fill > 0.2);
  assert.equal(w1.dramaturgia.sceneRuntime.cellarDoorDiscovered, true);
  assert.equal(w1.encounter001.steamStaircaseActive, true);
  assert.equal(w1.encounter001.doorDiscovered, true);
  assert.equal(w1.dramaturgia.sceneRuntime.episodeOutcomes['001'], 'observed');

  // Legitimately progress via Farewell -> Interval -> Home -> 002 (unified contemplative) -> Farewell -> Interval -> Home -> 003 (unified contemplative)
  let w2 = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w1))));
  assert.equal(w2.dramaturgia.activeEpisodeId, '002');
  w2 = beginContemplativeScene(w2, '002').world;
  for (let i = 0; i < 25 && w2.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w2 = advanceContemplativeScene(w2).world;
  }
  assert.equal(w2.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(w2.dramaturgia.completedEpisodes.includes('002'), true);
  assert.equal(w2.encounter002.bodeAdjustedCloth, true);
  assert.equal(w2.encounter002.lampFlickered, true);
  assert.equal(w2.encounter002.reflectionSmileState, 'settled_true');

  let w = beginNextVisitFromInterval(enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w2))));
  assert.equal(w.dramaturgia.activeEpisodeId, '003');
  w = beginContemplativeScene(w, '003').world;
  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, true);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), false);

  const observedBoardStages: string[] = [w.encounter003.chalkBoardStage];
  for (let i = 0; i < 25 && w.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    w = advanceContemplativeScene(w).world;
    observedBoardStages.push(w.encounter003.chalkBoardStage);
  }
  assert.ok(observedBoardStages.includes('written'), '003 contemplative MUST pass through written chalkboard');
  assert.ok(observedBoardStages.includes('erased'), '003 contemplative MUST erase chalkboard in a separate step');
  assert.ok(observedBoardStages.includes('reappeared'), '003 contemplative MUST manifest Medo on chalkboard');

  assert.equal(w.dramaturgia.sceneRuntime.contemplativeActive, false);
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  assert.equal(w.dramaturgia.sceneRuntime.episodeOutcomes['003'], 'observed');
  // Unified contemplative 003 MUST have lived resistance, pronouncing "Medo", labeling, and shelving
  assert.equal(w.encounter003.resistanceSpoken, true);
  assert.equal(w.encounter003.medoSpokenByProtagonist, true);
  assert.equal(w.encounter003.labelWrittenByBode, true);
  assert.equal(w.encounter003.jarPlacedOnShelf, true);
  assert.equal(w.dramaturgia.medoLabeled, true);
  assert.ok(w.narrativeObjects.frasco_medo.properties.includes('rotulado_medo'));
});

test('Episodes 003, 018, 020 and 022 NEVER auto-complete from prior state or unrelated actions', () => {
  let w = createInitialWorldState();
  w = {
    ...w,
    savedDrinks: [
      createCoffeeDrink({
        grain: 'meia_noite',
        aroma: 'cardamomo',
        method: 'bule_cobre',
        customName: 'Café Prévio',
      }),
    ],
    tableObjects: {
      ...w.tableObjects,
      pano: { ...w.tableObjects.pano, active: true },
    },
  };

  const w003 = enterEpisode(w, '003');
  assert.equal(isEpisodeSatisfiedByWorld('003', w003, evaluateTableSimulation(w003.tableObjects)), false);

  const w018 = enterEpisode(w, '018');
  assert.equal(isEpisodeSatisfiedByWorld('018', w018, evaluateTableSimulation(w018.tableObjects)), false);

  const w020 = enterEpisode(w, '020');
  assert.equal(isEpisodeSatisfiedByWorld('020', w020, evaluateTableSimulation(w020.tableObjects)), false);

  const w022 = enterEpisode(w, '022');
  assert.equal(isEpisodeSatisfiedByWorld('022', w022, evaluateTableSimulation(w022.tableObjects)), false);
});

test('Ruptura II NEVER turns Cadeira Pequena sideways merely on entering ruptura_2; only when enacted', () => {
  const w0 = createInitialWorldState();
  const wEntered = enterEpisode(w0, 'ruptura_2');
  assert.equal(wEntered.dramaturgia.cadeiraPequenaSideways, false);
  assert.equal(wEntered.dramaturgia.completedEpisodes.includes('ruptura_2'), false);

  const wEnacted = applyEpisodeAction(wEntered, 'ruptura_2', 'primary');
  assert.equal(wEnacted.dramaturgia.ruptura2Seated, true);
  assert.equal(wEnacted.dramaturgia.cadeiraPequenaSideways, true);
  assert.equal(wEnacted.dramaturgia.completedEpisodes.includes('ruptura_2'), true);
});

test('Xícara 019 strikes a fictional house rule while keeping text intact and completes episode', () => {
  assert.equal(HOUSE_RULES_019.length, 6);
  const w0 = createInitialWorldState();
  const w1 = applyEpisodeAction(w0, '019', 'rule', 0);
  assert.equal(w1.dramaturgia.struckRuleIndex, 0);
  assert.equal(w1.dramaturgia.completedEpisodes.includes('019'), true);
  assert.equal(w1.dramaturgia.sceneRuntime.episodeOutcomes['019'], 'realized');
});

test('Ruptura I completes with either a Portal I vestige object or silent observation through explicit non-premature stages', () => {
  assert.ok(RUPTURA1_OBJECTS.length >= 10);
  const w0 = createInitialWorldState();
  // On Cup 001 (before 017 completes), Ruptura I actions MUST be refused
  const blockedEarly = applyEpisodeAction(w0, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(blockedEarly.dramaturgia.ruptura1Uncovered, false);
  assert.equal(blockedEarly.dramaturgia.ruptura1Stage, 'covered');

  // Eligible Ruptura I chamber state (after 017 completed and entered ruptura_1)
  const wEligible = {
    ...w0,
    dramaturgia: {
      ...w0.dramaturgia,
      activeEpisodeId: 'ruptura_1' as const,
      completedEpisodes: ['017' as const],
    },
  };

  const wUncovered = applyEpisodeAction(wEligible, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(wUncovered.dramaturgia.ruptura1Uncovered, true);
  assert.equal(wUncovered.dramaturgia.ruptura1Stage, 'uncovered');
  assert.equal(wUncovered.dramaturgia.completedEpisodes.includes('ruptura_1'), false);

  const wObj = applyEpisodeAction(wUncovered, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  assert.equal(wObj.dramaturgia.ruptura1ChosenObject, 'xicara_rachada');
  assert.equal(wObj.limiarMirrorAwakened, true);
  assert.equal(wObj.dramaturgia.ruptura1Stage, 'manifested');
  // Approaching an object manifests the response WITHOUT prematurely concluding Ruptura I
  assert.equal(wObj.dramaturgia.completedEpisodes.includes('ruptura_1'), false);

  const wSealed = applyEpisodeAction(wObj, 'ruptura_1', 'ruptura1_seal');
  assert.equal(wSealed.dramaturgia.ruptura1Stage, 'sealed');
  assert.equal(wSealed.dramaturgia.completedEpisodes.includes('ruptura_1'), false);

  const wConcluded = applyEpisodeAction(wSealed, 'ruptura_1', 'ruptura1_conclude');
  assert.equal(wConcluded.dramaturgia.ruptura1Stage, 'concluded');
  assert.equal(wConcluded.dramaturgia.completedEpisodes.includes('ruptura_1'), true);
  assert.equal(wConcluded.dramaturgia.sceneRuntime.episodeOutcomes['ruptura_1'], 'realized');

  const wSilentManifest = applyEpisodeAction(wUncovered, 'ruptura_1', 'observe');
  assert.equal(wSilentManifest.dramaturgia.ruptura1ChosenObject, 'silencio');
  assert.equal(wSilentManifest.dramaturgia.ruptura1Stage, 'manifested');
  assert.equal(wSilentManifest.dramaturgia.completedEpisodes.includes('ruptura_1'), false);

  const wSilentConcluded = applyEpisodeAction(
    applyEpisodeAction(wSilentManifest, 'ruptura_1', 'ruptura1_seal'),
    'ruptura_1',
    'ruptura1_conclude'
  );
  assert.equal(wSilentConcluded.dramaturgia.completedEpisodes.includes('ruptura_1'), true);
  assert.equal(wSilentConcluded.dramaturgia.sceneRuntime.episodeOutcomes['ruptura_1'], 'observed');
});

test('Ruptura I staged approach -> developing -> manifested and clear_object flow', () => {
  const w0 = createInitialWorldState();
  const wEligible = {
    ...w0,
    dramaturgia: {
      ...w0.dramaturgia,
      activeEpisodeId: 'ruptura_1' as const,
      completedEpisodes: ['017' as const],
    },
  };
  const wUncovered = applyEpisodeAction(wEligible, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(wUncovered.dramaturgia.ruptura1Stage, 'uncovered');

  // Approaching a vestige enters genuine object_approached developing stage
  const wApproached = applyEpisodeAction(wUncovered, 'ruptura_1', 'ruptura1_approach', 'lamparina');
  assert.equal(wApproached.dramaturgia.ruptura1Stage, 'object_approached');
  assert.equal(wApproached.dramaturgia.ruptura1ChosenObject, 'lamparina');

  // Confirming manifest completes the glass emergence into manifested
  const wManifested = applyEpisodeAction(wApproached, 'ruptura_1', 'ruptura1_confirm_manifest');
  assert.equal(wManifested.dramaturgia.ruptura1Stage, 'manifested');
  assert.equal(wManifested.dramaturgia.ruptura1ChosenObject, 'lamparina');

  // Changing object cleanly clears chosen object and returns to uncovered (without re-covering mirror)
  const wCleared = applyEpisodeAction(wManifested, 'ruptura_1', 'ruptura1_clear_object');
  assert.equal(wCleared.dramaturgia.ruptura1Stage, 'uncovered');
  assert.equal(wCleared.dramaturgia.ruptura1Uncovered, true);
  assert.equal(wCleared.dramaturgia.ruptura1ChosenObject, null);

  // Once sealed, clear_object MUST be refused
  const wSealed = applyEpisodeAction(wManifested, 'ruptura_1', 'ruptura1_seal');
  const wBlockedClear = applyEpisodeAction(wSealed, 'ruptura_1', 'ruptura1_clear_object');
  assert.equal(wBlockedClear.dramaturgia.ruptura1Stage, 'sealed');
  assert.equal(wBlockedClear.dramaturgia.ruptura1ChosenObject, 'lamparina');
});

test('Xícara 036 thermometer cools coffee across measurements while drinking early completes without penalty', () => {
  let w0 = createInitialWorldState();
  // Cross the rainy threshold first (serve_first_coffee canonically requires arrivedFromRain)
  w0 = completeArrivalFromRain(w0);
  // Ensure cup has hot coffee before measuring
  w0 = executeSceneAction(w0, '001', 'serve_first_coffee').world;
  const initialHeat = w0.tableObjects.xicara.heat;
  const t0 = getThermometerTempC(0, initialHeat);

  const w1 = applyEpisodeAction(w0, '036', 'thermometer');
  const w2 = applyEpisodeAction(w1, '036', 'thermometer');
  assert.equal(w2.dramaturgia.completedEpisodes.includes('036'), false);
  assert.ok(w2.tableObjects.xicara.heat < initialHeat);
  assert.ok(getThermometerTempC(2, w2.tableObjects.xicara.heat) < t0);

  const w3 = applyEpisodeAction(w2, '036', 'thermometer');
  assert.equal(w3.dramaturgia.completedEpisodes.includes('036'), true);
  assert.equal(w3.dramaturgia.episodeVariations['036'], 'measured_cold');

  const wEarly = applyEpisodeAction(w0, '036', 'secondary');
  assert.equal(wEarly.dramaturgia.drankBeforeMeasuring, true);
  assert.equal(wEarly.dramaturgia.completedEpisodes.includes('036'), true);
  assert.equal(wEarly.dramaturgia.episodeVariations['036'], 'drank_early');
});
