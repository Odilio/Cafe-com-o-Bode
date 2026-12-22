import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSETS,
  PROVISIONAL_ART_ASSETS,
  resolveArtSlot,
  resolveBodePoseAsset,
  resolveContextualBodePoseAsset,
  resolveJar003Plate,
  resolveReflection002Asset,
} from './assets';
import { AUDIO_ASSET_SLOTS, cafeAudio, PROVISIONAL_AUDIO_ASSETS } from './audio';
import {
  consumeCupLiquidWithReport,
  CUP_VISUAL_EMPTY_THRESHOLD,
  MIN_DRINKABLE_VOLUME,
} from './encounterEngine';
import { evaluatePerspectiveStudy006, nudgeCupOnOakTable } from './livingWorld';
import {
  getEpisodeImplementationStatus,
  NIGREDO_CAMPAIGN_SCOPE,
} from './dramaturgia';
import {
  advanceEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  inspectCellarDoorInEncounter001,
  refillCupInEncounter001,
} from './encounter001';
import {
  advanceChalkboardEraseIn003,
  advanceEncounter002,
  advanceEncounter003,
  getEncounter002Step,
  getEncounter003Step,
} from './mornings';
import {
  advancePortal1Morning,
  eraseChalkLineIn005,
  getPortal1MorningStep,
  holdWarmCupIn006,
  inspectSecondCupIn004,
  listenChairCreakIn009,
  noticeSmallNapkinIn005,
  orientMirrorIn006,
  PORTAL1_MORNING_IDS,
  refillCoffeeInPortal1Morning,
  rotateContrastCupIn006,
  sipCoffeeInPortal1Morning,
  toggleBlackLidIn007,
  toggleDoorBehindChairFocusIn010,
  toggleSpatialZoneIn007,
  touchRustyKeyIn007,
  triggerAutonomousSilentPourIn009,
  wipeStickySugarIn005,
} from './morningsPortal1';
import {
  advanceContemplativeScene,
  beginContemplativeScene,
} from './scenes';
import { createInitialWorldState, hydrateWorldState } from './storage';
import { WorldState } from './types';
import {
  beginNextVisitFromInterval,
  canDepartCurrentVisit,
  completeFarewellToInterval,
  createIsolatedRevisitSession,
  departCurrentVisit,
  enterHomeReflection,
  exitIsolatedRevisitSession,
  getHomeNextMorningAvailability,
} from './visitLifecycle';

function stepToNextVisit(w: WorldState): WorldState {
  assert.equal(canDepartCurrentVisit(w), true, `Must be able to depart from ${w.dramaturgia.activeEpisodeId}`);
  const departed = departCurrentVisit(w);
  assert.equal(departed.visit.phase, 'departed');
  const interval = completeFarewellToInterval(departed);
  assert.equal(interval.visit.farewellCompleted, true);
  const atHome = enterHomeReflection(interval);
  assert.equal(atHome.visit.intervalStage, 'home');
  return beginNextVisitFromInterval(atHome);
}

function finish001AcceptingCoffee(base = createInitialWorldState()): WorldState {
  let w = enterCafeIntoEncounter001(base).world;
  for (let i = 0; i < 30 && !w.dramaturgia.completedEpisodes.includes('001'); i++) {
    const step = getEncounter001Step(w);
    if (step.stepId === 'mov7_olhar_porta' && !w.encounter001.doorDiscovered) {
      w = inspectCellarDoorInEncounter001(w).world;
      continue;
    }
    if (step.choices.length === 0) break;
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);
  return w;
}

function finish002(w002: WorldState): WorldState {
  let w = w002;
  for (let i = 0; i < 20 && !w.dramaturgia.completedEpisodes.includes('002'); i++) {
    const step = getEncounter002Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter002(w, step.choices[0].id).world;
  }
  assert.equal(w.dramaturgia.completedEpisodes.includes('002'), true);
  return w;
}

function finish003(w003: WorldState): WorldState {
  let w = w003;
  for (let i = 0; i < 25 && !w.dramaturgia.completedEpisodes.includes('003'); i++) {
    if (w.encounter003.stepId === 'm003_quadro_palavras' && w.encounter003.chalkBoardStage === 'written') {
      w = advanceChalkboardEraseIn003(w).world;
      continue;
    }
    const step = getEncounter003Step(w);
    if (step.choices.length === 0) break;
    w = advanceEncounter003(w, step.choices[0].id).world;
  }
  assert.equal(w.dramaturgia.completedEpisodes.includes('003'), true);
  return w;
}

function finish004(w004: WorldState): WorldState {
  let w = advancePortal1Morning(w004, '004', 'notar_duas_xicaras_004').world;
  w = advancePortal1Morning(w, '004', 'olhar_segunda_xicara_004').world;
  w = advancePortal1Morning(w, '004', 'inclinar_mais_004').world;
  w = advancePortal1Morning(w, '004', 'olhar_traco_proprio_004').world;
  w = advancePortal1Morning(w, '004', 'comparar_duas_xicaras_004').world;
  w = advancePortal1Morning(w, '004', 'encerrar_conversa_004').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('004'), true);
  return w;
}

function finish005(w005: WorldState, sweetener: 'pure' | 'sweetened' = 'pure'): WorldState {
  let w = advancePortal1Morning(w005, '005', 'tentar_limpar_acucar_005').world;
  w = advancePortal1Morning(w, '005', 'olhar_quadro_sim_005').world;
  w = advancePortal1Morning(w, '005', 'apagar_linha_menor_005').world;
  w = advancePortal1Morning(w, '005', 'apagar_sim_005').world;
  w = advancePortal1Morning(
    w,
    '005',
    sweetener === 'pure' ? 'escolher_puro_005' : 'escolher_adocado_005'
  ).world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('005'), true);
  return w;
}

function finish006(w006: WorldState): WorldState {
  let w = advancePortal1Morning(w006, '006', 'observar_xicara_espelho_006').world;
  w = rotateContrastCupIn006(w, 160).world;
  w = orientMirrorIn006(w, 85).world;
  w = advancePortal1Morning(w, '006', 'aproximar_maos_006').world;
  w = advancePortal1Morning(w, '006', 'segurar_duas_maos_006').world;
  w = advancePortal1Morning(w, '006', 'sentir_calor_real_006').world;
  w = advancePortal1Morning(w, '006', 'encerrar_conversa_006').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('006'), true);
  return w;
}

function finish007(
  w007: WorldState,
  decision: 'turned_latch' | 'stepped_back' = 'stepped_back'
): WorldState {
  let w = advancePortal1Morning(w007, '007', 'destampar_xicara_007').world;
  w = advancePortal1Morning(w, '007', 'receber_chave_007').world;
  w = advancePortal1Morning(w, '007', 'caminhar_limiar_007').world;
  w = advancePortal1Morning(w, '007', 'reconhecer_limiar_007').world;
  w = advancePortal1Morning(
    w,
    '007',
    decision === 'turned_latch' ? 'testar_trinco_007' : 'recuar_limiar_007'
  ).world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('007'), true);
  return w;
}

function finish008(
  w008: WorldState,
  sweetener: 'pure' | 'sweetened' | 'untouched' = 'pure'
): WorldState {
  let w = advancePortal1Morning(w008, '008', 'primeiro_gole_008').world;
  w = advancePortal1Morning(w, '008', 'responder_entender_008').world;
  w = advancePortal1Morning(w, '008', 'segundo_gole_008').world;
  w = advancePortal1Morning(w, '008', 'olhar_acucareiro_008').world;
  const choice =
    sweetener === 'pure'
      ? 'manter_puro_008'
      : sweetener === 'sweetened'
        ? 'adocar_agora_008'
        : 'deixar_como_esta_008';
  w = advancePortal1Morning(w, '008', choice).world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('008'), true);
  return w;
}

function finish009(w009: WorldState): WorldState {
  // Item 18: asking about the second chair does NOT artificially register the silent pour
  let w = advancePortal1Morning(w009, '009', 'perguntar_cadeira_009').world;
  assert.equal(w.encounter009.secondCupServed, false);
  w = advancePortal1Morning(w, '009', 'acompanhar_bule_ferro_009').world;
  assert.equal(w.encounter009.secondCupServed, true);
  w = advancePortal1Morning(w, '009', 'escutar_silencio_009').world;
  w = advancePortal1Morning(w, '009', 'respeitar_vazio_009').world;
  w = advancePortal1Morning(w, '009', 'encerrar_conversa_009').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('009'), true);
  return w;
}

function finish010(w010: WorldState, writeNapkin = true): WorldState {
  let w = advancePortal1Morning(w010, '010', 'escutar_arranhao_010').world;
  w = advancePortal1Morning(w, '010', 'escutar_nao_010').world;
  w = advancePortal1Morning(w, '010', 'escutar_chega_010').world;
  w = advancePortal1Morning(w, '010', 'escutar_eu_avisei_010').world;
  w = advancePortal1Morning(w, '010', 'escutar_ultima_batida_010').world;
  w = advancePortal1Morning(w, '010', 'olhar_guardanapo_010').world;
  w = advancePortal1Morning(
    w,
    '010',
    writeNapkin ? 'marcar_traco_guardanapo_010' : 'apenas_ler_guardanapo_010'
  ).world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('010'), true);
  return w;
}

// ============================================================================
// BLOCO A: REVISIT RECONSTRUCTION, DROP-IN ART SLOTS & SNAPSHOTS
// ============================================================================

test('Bloco A (§4): refuse-then-accept 001 coffee preserves coffee truth across 002 revisit and snapshot restore', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  // Advance to mov4_oferta_cafe and refuse initially
  for (let i = 0; i < 15 && w.encounter001.stepId !== 'mov4_oferta_cafe'; i++) {
    const step = getEncounter001Step(w);
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  assert.equal(w.encounter001.stepId, 'mov4_oferta_cafe');
  const refuseChoice = getEncounter001Step(w).choices.find((c) => c.id !== 'aceitar_cafe' && c.id !== 'perguntar_que_cafe');
  assert.ok(refuseChoice, '001 must offer a refusal choice at mov4_oferta_cafe');
  w = advanceEncounter001(w, refuseChoice.id).world;
  assert.equal(w.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(w.encounter001.coffeeServedInEncounter, false);

  // Player later accepts/asks for coffee during 001!
  w = refillCupInEncounter001(w).world;
  assert.equal(w.encounter001.coffeeServedInEncounter, true);
  assert.equal(w.dramaturgia.sceneRuntime.scene001FirstCoffeeServed, true);

  // Finish the rest of 001 cleanly
  for (let i = 0; i < 20 && !w.dramaturgia.completedEpisodes.includes('001'); i++) {
    const step = getEncounter001Step(w);
    if (step.stepId === 'mov7_olhar_porta' && !w.encounter001.doorDiscovered) {
      w = inspectCellarDoorInEncounter001(w).world;
      continue;
    }
    if (step.choices.length === 0) break;
    w = advanceEncounter001(w, step.choices[0].id).world;
  }
  assert.equal(w.dramaturgia.completedEpisodes.includes('001'), true);

  // Transition to 002 captures an authentic visitEntrySnapshot for 002
  const w002 = stepToNextVisit(w);
  assert.equal(w002.dramaturgia.activeEpisodeId, '002');
  assert.ok(w002.visitEntrySnapshots['002'], 'Snapshot for 002 MUST be captured on entry');
  // Snapshots MUST be non-recursive (never contain nested visitEntrySnapshots)
  assert.equal('visitEntrySnapshots' in (w002.visitEntrySnapshots['002'] as object), false);

  const w003 = stepToNextVisit(finish002(w002));
  assert.equal(w003.dramaturgia.activeEpisodeId, '003');

  // Revisit 002 via snapshot -> coffee truth preserved!
  const snapRevisit = createIsolatedRevisitSession(w003, '002');
  assert.equal(snapRevisit.revisitWorld.encounter001.coffeeServedInEncounter, true);
  assert.equal(snapRevisit.revisitWorld.dramaturgia.sceneRuntime.scene001FirstCoffeeServed, true);

  // Even WITHOUT a snapshot (legacy save fallback), refuse-then-accept MUST NOT wrongly wipe coffeeServedInEncounter!
  const legacyNoSnap: WorldState = { ...w003, visitEntrySnapshots: {} };
  const fallbackRevisit = createIsolatedRevisitSession(legacyNoSnap, '002');
  assert.equal(fallbackRevisit.revisitWorld.preferences.refusedFirstCoffeeInitially, true);
  assert.equal(fallbackRevisit.revisitWorld.encounter001.coffeeServedInEncounter, true);
  assert.equal(fallbackRevisit.revisitWorld.dramaturgia.sceneRuntime.scene001FirstCoffeeServed, true);
});

test('Bloco A (§4 & §16): drop-in art slots resolve cleanly without changing narrative logic', () => {
  // Default fallbacks and newly integrated painterly runtime plates
  assert.equal(resolveJar003Plate('closed'), null);
  assert.equal(resolveJar003Plate('open'), ASSETS.frascoEscuroAberto003);
  assert.equal(resolveJar003Plate('labeled'), null);
  assert.equal(resolveReflection002Asset('coffee').isApprovedPlate, true);
  assert.equal(resolveReflection002Asset('spoon').isApprovedPlate, true);
  assert.equal(resolveReflection002Asset('coffee', undefined, 'settled_calm').src, ASSETS.reflexoAssentado002);
  assert.equal(resolveReflection002Asset('coffee', { reflexoCafe002: null }).isApprovedPlate, false);
  assert.equal(resolveReflection002Asset('coffee', { reflexoCafe002: null }).src, ASSETS.protagonista);
  assert.equal(resolveArtSlot('gatoPreto004'), ASSETS.gatoPreto004);
  assert.equal(resolveArtSlot('cadeiraAdulta004'), ASSETS.cadeiraAdulta004);
  assert.equal(resolveArtSlot('vitrola006'), ASSETS.vitrola006);
  assert.equal(resolveArtSlot('portaAtrasCadeira010'), null);

  // Drop-in override immediately switches rendered source without touching narrative code
  assert.equal(
    resolveJar003Plate('labeled', { frascoMedoRotulado003: '/assets/approved/jar_medo.webp' }),
    '/assets/approved/jar_medo.webp'
  );
  const approvedCoffeeRef = resolveReflection002Asset('coffee', {
    reflexoCafe002: '/assets/approved/ref_coffee.webp',
  });
  assert.equal(approvedCoffeeRef.isApprovedPlate, true);
  assert.equal(approvedCoffeeRef.src, '/assets/approved/ref_coffee.webp');
  assert.equal(
    resolveBodePoseAsset('servir_cafe', { bodeServindo: '/assets/approved/bode_servindo_v2.webp' }),
    '/assets/approved/bode_servindo_v2.webp'
  );
  assert.equal(
    resolveArtSlot('portaAtrasCadeira010', { portaAtrasCadeira010: '/assets/approved/door_010.webp' }),
    '/assets/approved/door_010.webp'
  );

  // All 004–010 art slots are explicitly tracked in PROVISIONAL_ART_ASSETS
  const keys = new Set(PROVISIONAL_ART_ASSETS.map((e) => e.slotKey));
  for (const requiredSlot of [
    'gatoPreto004',
    'segundaXicara004',
    'cadeiraAdulta004',
    'acucarDerramado005',
    'guardanapoMesa005',
    'guardanapoPequenoMesaBaixa005',
    'xicaraContraste006',
    'espelhoManchado006',
    'tampaPreta007',
    'chaveEnferrujada007',
    'facaAfiada007',
    'acucareiro008',
    'portaAtrasCadeira010',
  ] as const) {
    assert.ok(keys.has(requiredSlot), `PROVISIONAL_ART_ASSETS must track ${requiredSlot}`);
  }
});

// ============================================================================
// CONTINUOUS TRAVERSAL 001 -> 010 + LEGITIMATE 011 CONTINUITY
// ============================================================================

test('Continuous campaign traversal from 001 through 010 preserves farewell/interval cycle and leaves 011 legitimately available', () => {
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.totalCups, 85);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.totalPortals, 5);
  assert.equal(NIGREDO_CAMPAIGN_SCOPE.totalRuptures, 5);
  for (const id of ['001', '002', '003', ...PORTAL1_MORNING_IDS, '011', '012', '013', '014', '015', '016', '017'] as const) {
    assert.equal(getEpisodeImplementationStatus(id), 'playable');
  }
  assert.equal(getEpisodeImplementationStatus('018'), 'reference_only');

  let w = finish001AcceptingCoffee();
  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '002');
  w = finish002(w);

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '003');
  w = finish003(w);

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '004');
  w = finish004(w);

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '005');
  w = finish005(w, 'pure');

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '006');
  w = finish006(w);

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '007');
  w = finish007(w, 'stepped_back');

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '008');
  w = finish008(w, 'pure');

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '009');
  w = finish009(w);

  w = stepToNextVisit(w);
  assert.equal(w.dramaturgia.activeEpisodeId, '010');
  w = finish010(w, true);

  // Departing 010 enters home reflection serenely and now offers playable Cup 011 cleanly
  const atHome010 = enterHomeReflection(completeFarewellToInterval(departCurrentVisit(w)));
  assert.equal(atHome010.visit.intervalStage, 'home');
  assert.equal(atHome010.visit.pendingNextEpisodeId, '011');
  assert.equal(getHomeNextMorningAvailability(atHome010).available, true);
  const entered011 = beginNextVisitFromInterval(atHome010);
  assert.equal(entered011.dramaturgia.activeEpisodeId, '011');
  for (const id of ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010'] as const) {
    assert.ok(atHome010.dramaturgia.completedEpisodes.includes(id), `Completed list must contain ${id}`);
  }

  // Isolated revisit of 006 restores exact 006 entry state and returns cleanly
  const revisit006 = createIsolatedRevisitSession(atHome010, '006');
  assert.equal(revisit006.revisitWorld.dramaturgia.activeEpisodeId, '006');
  assert.equal(revisit006.revisitWorld.dramaturgia.completedEpisodes.includes('006'), false);
  assert.equal(revisit006.revisitWorld.encounter006.vinylScratchActive, true);
  assert.equal(revisit006.revisitWorld.encounter006.hairlineCrackHeard, false);

  const restored = exitIsolatedRevisitSession(revisit006.campaignBackup);
  assert.equal(restored.dramaturgia.activeEpisodeId, '010');
  assert.equal(restored.dramaturgia.completedEpisodes.includes('010'), true);
});

// ============================================================================
// PER-CUP LITERARY & MECHANICAL INVARIANTS (004–010)
// ============================================================================

test('Cup 004: gated reflection discovery, autonomous cat progression, and zero premature closure from direct inspection', () => {
  let w = stepToNextVisit(finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee())))));
  assert.equal(w.dramaturgia.activeEpisodeId, '004');
  assert.equal(w.encounter004.catState, 'absent');

  // At initial arrival (m004_chegada), direct inspection stays capped at phase 0 so later beats are never spoiled prematurely
  const earlyInspect = inspectSecondCupIn004(w);
  assert.equal(earlyInspect.world.encounter004.reflectionPhase, 0);
  assert.equal(earlyInspect.world.dramaturgia.sceneRuntime.scene004SecondCupInspected, true);
  assert.equal(earlyInspect.world.dramaturgia.completedEpisodes.includes('004'), false);

  // Full authored flow unlocks reflection phases progressively & advances cat autonomously
  w = advancePortal1Morning(w, '004', 'notar_duas_xicaras_004').world;
  assert.equal(w.encounter004.saucerDropsPoured, true);
  assert.equal(w.encounter004.catState, 'sniffing_saucer');

  // Phase 1 now available via direct inspection without closing episode
  const phase1Inspect = inspectSecondCupIn004(w);
  assert.equal(phase1Inspect.changed, true);
  assert.equal(phase1Inspect.world.encounter004.reflectionPhase, 1);
  assert.equal(phase1Inspect.world.dramaturgia.completedEpisodes.includes('004'), false);
  // Cannot leap straight to phase 2 yet
  assert.equal(inspectSecondCupIn004(phase1Inspect.world).world.encounter004.reflectionPhase, 1);

  w = advancePortal1Morning(phase1Inspect.world, '004', 'olhar_segunda_xicara_004').world;
  assert.equal(w.encounter004.catState, 'sniffing_saucer');
  const phase2Inspect = inspectSecondCupIn004(w);
  assert.equal(phase2Inspect.changed, true);
  assert.equal(phase2Inspect.world.encounter004.reflectionPhase, 2);

  w = advancePortal1Morning(phase2Inspect.world, '004', 'inclinar_mais_004').world;
  assert.equal(w.encounter004.catState, 'curled_under_table');
  const phase3Inspect = inspectSecondCupIn004(w);
  assert.equal(phase3Inspect.changed, true);
  assert.equal(phase3Inspect.world.encounter004.reflectionPhase, 3);
  assert.equal(phase3Inspect.world.dramaturgia.completedEpisodes.includes('004'), false);

  w = advancePortal1Morning(phase3Inspect.world, '004', 'olhar_traco_proprio_004').world;
  w = advancePortal1Morning(w, '004', 'comparar_duas_xicaras_004').world;
  assert.equal(w.encounter004.cupsCompared, true);
  w = advancePortal1Morning(w, '004', 'encerrar_conversa_004').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('004'), true);
});

test('Cup 005: sticky sugar worsens (sugarCleaned stays false), napkin tears, 2-line chalkboard erases cleanly, discreet small napkin, free sweetener pause in contemplative mode', () => {
  let w = stepToNextVisit(
    finish004(stepToNextVisit(finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee()))))))
  );
  assert.equal(w.dramaturgia.activeEpisodeId, '005');
  assert.equal(w.encounter005.chalkStage, 'full_inscription');
  assert.equal(w.encounter005.sugarBowlPosition, 'withdrawn');

  // Direct tactile actions never close 005 prematurely
  w = wipeStickySugarIn005(w).world;
  assert.equal(w.encounter005.sugarMessState, 'spread_sticky');
  assert.equal(w.encounter005.napkinState, 'torn_sticky');
  assert.equal(w.portal1.sugarCleaned, false);
  w = noticeSmallNapkinIn005(w).world;
  assert.equal(w.encounter005.smallNapkinNoticed, true);
  w = eraseChalkLineIn005(w).world;
  assert.equal(w.encounter005.chalkStage, 'minor_erased');
  assert.equal(w.dramaturgia.completedEpisodes.includes('005'), false);

  // Unified contemplative mode MUST pause at personal sweetener choice!
  let c = beginContemplativeScene(w, '005').world;
  let pausedForSweetener = false;
  for (let i = 0; i < 15 && c.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(c);
    c = res.world;
    if (res.awaitingDecision) {
      pausedForSweetener = true;
      assert.equal(c.encounter005.stepId, 'm005_acucareiro_volta');
      assert.equal(c.encounter005.sugarBowlPosition, 'returned');
      assert.equal(c.encounter005.chalkStage, 'erased');
      c = advancePortal1Morning(c, '005', 'escolher_adocado_005').world;
    }
  }
  assert.equal(pausedForSweetener, true, '005 contemplative mode MUST pause for personal sweetener choice');
  assert.equal(c.dramaturgia.completedEpisodes.includes('005'), true);
  assert.equal(c.encounter005.sweetenerChoice, 'sweetened');
  assert.equal(c.portal1.sugarCleaned, false, '005 sugarCleaned MUST remain false even after completion');
});

test('Cup 006: vinyl scratch stops strictly on hairline crack, warmth checks real cup heat, and tactile gestures never prematurely conclude', () => {
  let w = stepToNextVisit(
    finish005(
      stepToNextVisit(
        finish004(stepToNextVisit(finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee()))))))
      )
    )
  );
  assert.equal(w.dramaturgia.activeEpisodeId, '006');
  assert.equal(w.encounter006.vinylScratchActive, true);
  assert.equal(w.encounter006.hairlineCrackHeard, false);

  // Standalone tactile interactions (full contrast exterior->interior + jaw tilt) never conclude
  w = rotateContrastCupIn006(w, 160).world;
  w = orientMirrorIn006(w, 85).world;
  w = holdWarmCupIn006(w).world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('006'), false);

  // Sequenced progression triggers hairline crack -> stops vinyl -> softens mirror
  w = advancePortal1Morning(w, '006', 'observar_xicara_espelho_006').world;
  w = advancePortal1Morning(w, '006', 'aproximar_maos_006').world;
  const crackRes = advancePortal1Morning(w, '006', 'segurar_duas_maos_006');
  assert.equal(crackRes.audioCue, 'crack');
  w = crackRes.world;
  assert.equal(w.encounter006.hairlineCrackHeard, true);
  assert.equal(w.encounter006.vinylScratchActive, false);
  assert.equal(w.encounter006.mirrorExpression, 'softened_honest');

  // If cup is cold, 006 step honestly reflects coldness instead of pretending it's warm
  const cold006: WorldState = {
    ...w,
    tableObjects: { ...w.tableObjects, xicara: { ...w.tableObjects.xicara, heat: 0.1 } },
  };
  const coldStep = getPortal1MorningStep(cold006, '006');
  assert.ok(coldStep.choices.some((ch) => ch.id === 'reconhecer_frio_006'));
});

test('Cup 007: stepping back keeps cellarKeyTurned/keyUsed strictly FALSE, never descends into cellar, and pauses contemplative mode at threshold', () => {
  let w = stepToNextVisit(
    finish006(
      stepToNextVisit(
        finish005(
          stepToNextVisit(
            finish004(
              stepToNextVisit(finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee())))))
            )
          )
        )
      )
    )
  );
  assert.equal(w.dramaturgia.activeEpisodeId, '007');
  assert.equal(w.encounter007.blackLidOnCup, true);
  assert.equal(w.encounter007.knifeSharpeningActive, true);

  // Tactile gestures never prematurely close
  w = toggleBlackLidIn007(w).world;
  assert.equal(w.encounter007.blackLidOnCup, false);
  assert.equal(w.dramaturgia.completedEpisodes.includes('007'), false);

  // Run contemplative accompaniment — MUST pause at m007_decisao_limiar
  let c = beginContemplativeScene(w, '007').world;
  let pausedAtThreshold = false;
  for (let i = 0; i < 15 && c.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(c);
    c = res.world;
    if (res.awaitingDecision) {
      pausedAtThreshold = true;
      assert.equal(c.encounter007.stepId, 'm007_decisao_limiar');
      assert.equal(c.encounter007.spatialZone, 'cellar_threshold');
      c = advancePortal1Morning(c, '007', 'recuar_limiar_007').world;
    }
  }
  assert.equal(pausedAtThreshold, true, '007 contemplative mode MUST pause at cellar threshold decision');
  assert.equal(c.dramaturgia.completedEpisodes.includes('007'), true);
  assert.equal(c.encounter007.outcome, 'stepped_back');
  assert.equal(c.encounter007.keyUsed, false);
  assert.equal(c.portal1.cellarKeyTurned, false, 'stepped_back MUST NEVER set cellarKeyTurned to true!');
  assert.equal(c.perspective, 'sala', '007 stops at threshold and never forces cellar descent');

  // Verify touchRustyKey & toggleSpatialZone helpers (recuar_limiar_007 returns to table, toggle returns to threshold)
  assert.equal(c.encounter007.spatialZone, 'table');
  const toggled = toggleSpatialZoneIn007(c).world;
  assert.equal(toggled.encounter007.spatialZone, 'cellar_threshold');
  const touchedKey = touchRustyKeyIn007(toggled).world;
  assert.equal(touchedKey.encounter007.keyTouched, true);
});

test('Cup 008: strict liquid conservation without fabrication, clean bitter coffee without early sugar bowl, and honest non-drinking contemplative path', () => {
  let w = stepToNextVisit(
    finish007(
      stepToNextVisit(
        finish006(
          stepToNextVisit(
            finish005(
              stepToNextVisit(
                finish004(
                  stepToNextVisit(finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee())))))
                )
              )
            )
          )
        )
      )
    )
  );
  assert.equal(w.dramaturgia.activeEpisodeId, '008');
  assert.equal(w.encounter008.sugarBowlArrived, false, 'Sugar bowl MUST be absent at start of 008');

  // Standalone sipping never auto-concludes 008 and strictly reduces liquid
  const initialFill = w.tableObjects.xicara.fill;
  const afterSip = sipCoffeeInPortal1Morning(w).world;
  assert.equal(afterSip.dramaturgia.completedEpisodes.includes('008'), false);
  assert.ok(afterSip.tableObjects.xicara.fill < initialFill);

  // Strict liquid conservation: sipping from low fill (0.15) MUST reduce liquid, never fabricate coffee back up to 0.18!
  const lowCup008: WorldState = {
    ...w,
    tableObjects: { ...w.tableObjects, xicara: { ...w.tableObjects.xicara, fill: 0.15 } },
  };
  const afterLowFirstSip = advancePortal1Morning(lowCup008, '008', 'primeiro_gole_008').world;
  assert.ok(
    afterLowFirstSip.tableObjects.xicara.fill < 0.15,
    `First sip from 0.15 must reduce fill strictly, got ${afterLowFirstSip.tableObjects.xicara.fill}`
  );
  const afterMid = advancePortal1Morning(afterLowFirstSip, '008', 'responder_entender_008').world;
  const fillBeforeSecond = afterMid.tableObjects.xicara.fill;
  const afterLowSecondSip = advancePortal1Morning(afterMid, '008', 'segundo_gole_008').world;
  assert.ok(
    afterLowSecondSip.tableObjects.xicara.fill <= fillBeforeSecond,
    'Second sip must never fabricate liquid above previous fill'
  );

  // Empty cup MUST refuse fake sipping cleanly (zero volume created, audioCue: 'none')
  const emptyCup008: WorldState = {
    ...w,
    tableObjects: { ...w.tableObjects, xicara: { ...w.tableObjects.xicara, fill: 0 } },
  };
  const emptyStandaloneSip = sipCoffeeInPortal1Morning(emptyCup008);
  assert.equal(emptyStandaloneSip.changed, false);
  assert.equal(emptyStandaloneSip.audioCue, 'none');
  assert.equal(emptyStandaloneSip.world.tableObjects.xicara.fill, 0);

  // Strict liquid conservation & exact verbatim literary passages across 008 beats
  const firstSipRes = advancePortal1Morning(w, '008', 'primeiro_gole_008');
  assert.equal(firstSipRes.audioCue, 'sip');
  const step1 = getPortal1MorningStep(firstSipRes.world, '008');
  assert.ok(
    step1.lines.some((l) => l.includes('— Você quer colher antes de admitir que perdeu.')),
    'Cup 008 must preserve verbatim passage 1'
  );
  const midRes = advancePortal1Morning(firstSipRes.world, '008', 'responder_entender_008');
  const secondSipRes = advancePortal1Morning(midRes.world, '008', 'segundo_gole_008');
  assert.equal(secondSipRes.audioCue, 'sip');
  const step2 = getPortal1MorningStep(secondSipRes.world, '008');
  assert.ok(
    step2.lines.some((l) =>
      l.includes(
        'O segundo gole foi pior. Não porque estivesse mais amargo. Mas porque eu já não podia fingir surpresa.'
      )
    ),
    'Cup 008 must preserve verbatim passage 2'
  );
  const sugarRes = advancePortal1Morning(secondSipRes.world, '008', 'olhar_acucareiro_008');
  const step3 = getPortal1MorningStep(sugarRes.world, '008');
  assert.ok(
    step3.lines.some((l) => l.includes('— Não faça do amargo uma casa.')),
    'Cup 008 must preserve verbatim passage 3'
  );
  assert.ok(
    step3.lines.some((l) => l.includes('— Agora você sabe o que está adoçando.')),
    'Cup 008 must preserve verbatim passage 4'
  );

  // Sweetening choice produces coherent material consequence on currentDrink & active cup
  const sweetenedRes = advancePortal1Morning(sugarRes.world, '008', 'adocar_agora_008');
  assert.equal(sweetenedRes.world.encounter008.sweetenerChoice, 'sweetened');
  assert.equal(sweetenedRes.world.tableObjects.xicara.active, true);
  assert.match(sweetenedRes.world.currentDrink?.name ?? '', /adoçad/i);

  // Unified contemplative accompaniment follows non-drinking observant path without recording fake sips!
  let c = beginContemplativeScene(w, '008').world;
  let pausedAtSugar = false;
  for (let i = 0; i < 15 && c.dramaturgia.sceneRuntime.contemplativeActive; i++) {
    const res = advanceContemplativeScene(c);
    c = res.world;
    if (res.awaitingDecision) {
      pausedAtSugar = true;
      assert.equal(c.encounter008.stepId, 'm008_acucareiro_chega');
      assert.equal(c.encounter008.sugarBowlArrived, true);
      assert.equal(c.encounter008.observedWithoutDrinking, true);
      assert.equal(c.dramaturgia.sceneRuntime.scene008FirstSipOccurred, false);
      assert.equal(c.dramaturgia.sceneRuntime.scene008SecondSipOccurred, false);
      c = advancePortal1Morning(c, '008', 'deixar_como_esta_008').world;
    }
  }
  assert.equal(pausedAtSugar, true, '008 contemplative mode MUST pause for personal sweetener choice');
  assert.equal(c.dramaturgia.completedEpisodes.includes('008'), true);
  assert.equal(c.encounter008.sweetenerChoice, 'declined');
  assert.equal(c.dramaturgia.sceneRuntime.scene008FirstSipOccurred, false);
  assert.equal(c.dramaturgia.sceneRuntime.scene008SecondSipOccurred, false);
});

test('Cup 009: empty second cup on arrival, silent iron-kettle pour, all 5 chair-creak invariants, and adult chair never turns Cadeira Pequena', () => {
  let w = stepToNextVisit(
    finish008(
      stepToNextVisit(
        finish007(
          stepToNextVisit(
            finish006(
              stepToNextVisit(
                finish005(
                  stepToNextVisit(
                    finish004(
                      stepToNextVisit(finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee())))))
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
  assert.equal(w.dramaturgia.activeEpisodeId, '009');
  assert.equal(w.dramaturgia.smallChairOrientation, 'wall');
  assert.equal(w.encounter009.secondCupServed, false, 'Second cup MUST start empty on arrival before the silent iron-kettle pour');
  assert.equal(w.encounter009.chairCreaked, false);

  // Invariant 1: No premature chair creak before the silent iron-kettle pour
  const earlyCreak = listenChairCreakIn009(w);
  assert.equal(earlyCreak.changed, false);
  assert.equal(earlyCreak.audioCue, 'none');
  assert.equal(earlyCreak.world.encounter009.chairCreaked, false);
  assert.equal(earlyCreak.world.dramaturgia.smallChairOrientation, 'wall');

  // Autonomous silent iron-kettle pour on arrival works cleanly without audio
  const autoPour = triggerAutonomousSilentPourIn009(w);
  assert.equal(autoPour.changed, true);
  assert.equal(autoPour.audioCue, 'none', 'Autonomous 009 iron kettle pour MUST be completely silent');
  assert.equal(autoPour.world.encounter009.secondCupServed, true);
  assert.equal(autoPour.world.encounter009.ironKettleUsed, true);

  // Item 18: perguntar_cadeira_009 allows conversation while Bode acts and MUST NOT artificially serve the cup
  const askRes = advancePortal1Morning(w, '009', 'perguntar_cadeira_009');
  assert.equal(askRes.audioCue, 'none');
  assert.equal(askRes.world.encounter009.secondCupServed, false, 'Asking about the chair must never prematurely register secondCupServed');
  assert.equal(askRes.world.encounter009.silentPourOccurred, false, 'Asking about the chair must never prematurely register silentPourOccurred');
  assert.ok(askRes.world.encounter009.activeEverydayReply !== null, 'Conversation remains alive while Bode prepares the silent pour');

  // Completing the silent iron-kettle pour beat returns audioCue: 'none' (true silence!) and serves the second cup
  const pourRes = advancePortal1Morning(askRes.world, '009', 'acompanhar_bule_ferro_009');
  assert.equal(pourRes.audioCue, 'none', '009 iron kettle pour MUST be completely silent');
  w = pourRes.world;
  assert.equal(w.encounter009.ironKettleUsed, true);
  assert.equal(w.encounter009.secondCupServed, true);
  assert.equal(w.encounter009.secondCupUntouched, true);

  // Refill in 009 is also silent
  const lowered: WorldState = {
    ...w,
    tableObjects: { ...w.tableObjects, xicara: { ...w.tableObjects.xicara, fill: 0.2 } },
  };
  const refillRes = refillCoffeeInPortal1Morning(lowered);
  assert.equal(refillRes.audioCue, 'none');

  // Invariant 2 & 3: Creak works even while dwelling in silence, fires once, and is idempotent
  const silentState: WorldState = {
    ...w,
    encounter009: { ...w.encounter009, isDwellingInSilence: true },
  };
  const firstCreak = listenChairCreakIn009(silentState);
  assert.equal(firstCreak.changed, true);
  assert.equal(firstCreak.audioCue, 'wood_creak');
  assert.equal(firstCreak.world.encounter009.chairCreaked, true);
  assert.equal(firstCreak.world.dramaturgia.smallChairOrientation, 'wall');

  const secondCreak = listenChairCreakIn009(firstCreak.world);
  assert.equal(secondCreak.changed, false);
  assert.equal(secondCreak.audioCue, 'none');

  // Invariant 4: Exiting silence and advancing escutar_silencio_009 after the chair already creaked MUST NOT duplicate wood_creak audio!
  const resumed: WorldState = {
    ...firstCreak.world,
    encounter009: { ...firstCreak.world.encounter009, isDwellingInSilence: false },
  };
  const stepAfterCreak = advancePortal1Morning(resumed, '009', 'escutar_silencio_009');
  assert.equal(stepAfterCreak.audioCue, 'none');
  w = stepAfterCreak.world;

  w = advancePortal1Morning(w, '009', 'respeitar_vazio_009').world;
  w = advancePortal1Morning(w, '009', 'encerrar_conversa_009').world;
  assert.equal(w.dramaturgia.completedEpisodes.includes('009'), true);
  assert.equal(w.encounter009.secondCupServed, true);
  assert.equal(w.encounter009.secondCupUntouched, true);
  assert.equal(w.dramaturgia.smallChairOrientation, 'wall', '009 adult chair NEVER rotates Cadeira Pequena!');
});

test('Cup 010: restored literary sequence (empty sill cup -> scratch -> nao serves coffee -> chega drops -> eu_avisei drops -> final knock) and exact napkin phrase', () => {
  let w = stepToNextVisit(
    finish009(
      stepToNextVisit(
        finish008(
          stepToNextVisit(
            finish007(
              stepToNextVisit(
                finish006(
                  stepToNextVisit(
                    finish005(
                      stepToNextVisit(
                        finish004(
                          stepToNextVisit(
                            finish003(stepToNextVisit(finish002(stepToNextVisit(finish001AcceptingCoffee()))))
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
  assert.equal(w.dramaturgia.activeEpisodeId, '010');
  assert.equal(w.narrativeObjects.porta_atras_cadeira.present, true);
  assert.equal(w.encounter010.doorCupServed, false, 'Sill cup MUST begin empty before Bode serves coffee after Não');
  assert.equal(w.encounter010.doorCupFill, 0);

  // Focus toggle does not conclude
  w = toggleDoorBehindChairFocusIn010(w).world;
  assert.equal(w.encounter010.spatialZone, 'behind_chair_door');
  assert.equal(w.dramaturgia.completedEpisodes.includes('010'), false);

  // Beat 1: scratch -> sill cup still empty, listeningSessionActive starts
  const resScratch = advancePortal1Morning(w, '010', 'escutar_arranhao_010');
  assert.equal(resScratch.audioCue, 'door_scratch');
  w = resScratch.world;
  assert.ok(w.encounter010.heardEvents.includes('scratch'));
  assert.ok(w.encounter010.lastHeardCaption);
  assert.equal(w.encounter010.doorCupServed, false);
  assert.equal(w.encounter010.doorCupFill, 0);
  assert.equal(w.encounter010.listeningSessionActive, true);

  // Beat 2: "Não." -> voice_nao, Bode serves coffee on sill (0.86, stage 0)
  const resNao = advancePortal1Morning(w, '010', 'escutar_nao_010');
  assert.equal(resNao.audioCue, 'voice_nao');
  w = resNao.world;
  assert.ok(w.encounter010.heardEvents.includes('nao'));
  assert.equal(w.encounter010.doorCupServed, true);
  assert.equal(w.encounter010.doorCupReductionStage, 0);
  assert.equal(w.encounter010.doorCupFill, 0.86);

  // Beat 3: "Chega." -> voice_chega, sill cup drops to 0.52 (stage 1)
  const resChega = advancePortal1Morning(w, '010', 'escutar_chega_010');
  assert.equal(resChega.audioCue, 'voice_chega');
  w = resChega.world;
  assert.ok(w.encounter010.heardEvents.includes('chega'));
  assert.equal(w.encounter010.doorCupReductionStage, 1);
  assert.equal(w.encounter010.doorCupFill, 0.52);

  // Simulate mid-encounter save + JSON roundtrip + reload hydration!
  const serialized = JSON.parse(JSON.stringify(w));
  const reloaded = hydrateWorldState(serialized);
  assert.equal(reloaded.encounter010.stepId, w.encounter010.stepId);
  assert.equal(reloaded.encounter010.doorCupServed, true);
  assert.equal(reloaded.encounter010.doorCupReductionStage, 1);
  assert.equal(reloaded.encounter010.doorCupFill, 0.52);

  // Beat 4: "Eu avisei." -> voice_eu_avisei, sill cup drops to 0.22 (stage 2)
  const resAvisei = advancePortal1Morning(reloaded, '010', 'escutar_eu_avisei_010');
  assert.equal(resAvisei.audioCue, 'voice_eu_avisei');
  w = resAvisei.world;
  assert.ok(w.encounter010.heardEvents.includes('eu_avisei'));
  assert.equal(w.encounter010.doorCupReductionStage, 2);
  assert.equal(w.encounter010.doorCupFill, 0.22);

  // Beat 5: final knock -> door_knock, stays at 0.22, listening session ends cleanly before napkin choice
  const resKnock = advancePortal1Morning(w, '010', 'escutar_ultima_batida_010');
  assert.equal(resKnock.audioCue, 'door_knock');
  w = resKnock.world;
  assert.ok(w.encounter010.heardEvents.includes('final_knock'));
  assert.equal(w.encounter010.heardEvents.length, 5);
  assert.equal(w.encounter010.doorCupReductionStage, 2);
  assert.equal(w.encounter010.doorCupFill, 0.22);
  assert.equal(w.encounter010.listeningSessionActive, false);

  // Path A: Leave napkin untouched -> completes legitimately without forcing confession!
  const untouched = advancePortal1Morning(w, '010', 'deixar_guardanapo_intocado_010').world;
  assert.equal(untouched.dramaturgia.completedEpisodes.includes('010'), true);
  assert.equal(untouched.encounter010.napkinOption, 'untouched');
  assert.equal(untouched.dramaturgia.sceneRuntime.scene010NapkinChoice, 'untouched');

  // Path B: Take napkin and start phrase -> completes with exact approved phrase
  let withNapkin = advancePortal1Morning(w, '010', 'olhar_guardanapo_010').world;
  withNapkin = advancePortal1Morning(withNapkin, '010', 'marcar_traco_guardanapo_010').world;
  assert.equal(withNapkin.dramaturgia.completedEpisodes.includes('010'), true);
  assert.equal(withNapkin.encounter010.napkinOption, 'noted');
  assert.equal(withNapkin.encounter010.napkinStartedPhrase, 'Eu tentei avisar quando…');
  assert.equal(withNapkin.dramaturgia.sceneRuntime.scene010NapkinChoice, 'noted');
});

test('§1 Harmonized gothic Bode poses provide dedicated porta and manipulando artwork distinct from janela and servir', () => {
  const repouso = resolveBodePoseAsset('repouso');
  const sorriso = resolveBodePoseAsset('sorriso_discreto');
  const porta = resolveBodePoseAsset('direcionar_porta');
  const janela = resolveBodePoseAsset('olhar_janela');
  const manipulando = resolveBodePoseAsset('manipular_objeto');
  const servindo = resolveBodePoseAsset('servir_cafe');

  assert.match(repouso, /bode_nigredo_repouso\.webp$/);
  assert.match(sorriso, /bode_nigredo_sorriso\.webp$/);
  assert.match(porta, /bode_nigredo_porta\.webp$/);
  assert.match(manipulando, /bode_nigredo_manipulando\.webp$/);
  assert.notEqual(porta, janela, 'direcionar_porta must have its own pose distinct from olhar_janela');
  assert.notEqual(manipulando, servindo, 'manipular_objeto must have its own pose distinct from servir_cafe');
});

test('§3 Cup 006 distinguishes object presentation from real observation (contrast & mirror stay false until inspected)', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '006';

  // Merely commenting on the vinyl record advances the dialogue, NOT real observation of cup or mirror
  w = advancePortal1Morning(w, '006', 'comentar_disco_006').world;
  assert.equal(w.encounter006.stepId, 'm006_porcelana_espelho');
  const studyPresentedOnly = evaluatePerspectiveStudy006(w);
  assert.equal(studyPresentedOnly.contrastObserved, false);
  assert.equal(studyPresentedOnly.mirrorObserved, false);
  assert.equal(studyPresentedOnly.discoveredRelationsCount, 0);

  // Partial rotation (36°) does NOT count as full contrast inspection; rotating into interior_dark does
  w = rotateContrastCupIn006(w, 36).world;
  assert.equal(evaluatePerspectiveStudy006(w).contrastObserved, false);
  w = rotateContrastCupIn006(w, 124).world;
  const studyAfterCup = evaluatePerspectiveStudy006(w);
  assert.equal(studyAfterCup.contrastObserved, true);
  assert.equal(studyAfterCup.mirrorObserved, false);
  assert.equal(studyAfterCup.discoveredRelationsCount, 1);

  // Tilting the smudged mirror into the tense jaw angle marks mirrorObserved honestly
  w = orientMirrorIn006(w, 85).world;
  const studyAfterMirror = evaluatePerspectiveStudy006(w);
  assert.equal(studyAfterMirror.contrastObserved, true);
  assert.equal(studyAfterMirror.mirrorObserved, true);
  assert.equal(studyAfterMirror.discoveredRelationsCount, 2);
});

test('§6 Cup 008 eliminates consecutive repetition, preserves sub-threshold liquid physically, and refuses sweetening an empty cup', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '008';

  // Minimal liquid conservation: sub-threshold fill (e.g. 0.003) never vanishes spontaneously on refused sip
  const minimalCup = { ...w.tableObjects.xicara, fill: 0.003, active: true };
  assert.ok(minimalCup.fill < MIN_DRINKABLE_VOLUME);
  assert.ok(minimalCup.fill < CUP_VISUAL_EMPTY_THRESHOLD);
  const refusedSip = consumeCupLiquidWithReport(minimalCup, 0.14);
  assert.equal(refusedSip.hadLiquid, false);
  assert.equal(refusedSip.consumed, 0);
  assert.equal(refusedSip.cup.fill, 0.003, 'Minimal liquid residue must be preserved untouched on refused sip');

  // Fill cup as on arrival into Morning 008, advance to second sip beat, and verify ZERO consecutive repetition
  w = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, fill: 0.88, active: true, heat: 0.85 },
    },
  };
  w = advancePortal1Morning(w, '008', 'primeiro_gole_008').world;
  w = advancePortal1Morning(w, '008', 'responder_entender_008').world;
  w = advancePortal1Morning(w, '008', 'segundo_gole_008').world;
  assert.equal(w.encounter008.stepId, 'm008_segundo_gole');
  const secondSipStep = getPortal1MorningStep(w, '008');
  const canonicalLine =
    'O segundo gole foi pior. Não porque estivesse mais amargo. Mas porque eu já não podia fingir surpresa.';
  const inProse = (secondSipStep.sensoryProse ?? '').includes(canonicalLine);
  const inLinesCount = secondSipStep.lines.filter((l) => l.includes(canonicalLine)).length;
  assert.equal(inProse, false, 'sensoryProse must not duplicate the canonical second-sip sentence');
  assert.equal(inLinesCount, 1, 'Canonical second-sip sentence must appear cleanly once');

  // Empty the cup completely, then advance to choice beat and attempt to sweeten an empty cup
  w = advancePortal1Morning(w, '008', 'olhar_acucareiro_008').world;
  assert.equal(w.encounter008.stepId, 'm008_acucareiro_chega');
  const empty008: WorldState = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, fill: 0, active: false },
    },
  };
  const emptySweetenAttempt = advancePortal1Morning(empty008, '008', 'adocar_agora_008');
  assert.equal(emptySweetenAttempt.changed, false, 'Must refuse dissolving sugar into an empty cup');
  assert.equal(emptySweetenAttempt.world.encounter008.sweetenerChoice, 'none');
  assert.equal(emptySweetenAttempt.world.encounter008.stepId, 'm008_acucareiro_chega');
  assert.match(emptySweetenAttempt.world.lastObservation ?? '', /vazia/i);

  // After refilling, sweetening works normally
  const refilled = refillCoffeeInPortal1Morning(empty008).world;
  const sweetenAfterRefill = advancePortal1Morning(refilled, '008', 'adocar_agora_008');
  assert.equal(sweetenAfterRefill.changed, true);
  assert.equal(sweetenAfterRefill.world.encounter008.sweetenerChoice, 'sweetened');
});

test('§7 Cup 009 autonomous silent iron-kettle pour decouples staging from dialogue and preserves arrival question', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '009';
  assert.equal(w.encounter009.stepId, 'm009_chegada_cadeira_lado');
  assert.equal(w.encounter009.secondCupServed, false);

  // Autonomous silent pour serves the second cup WITHOUT erasing the player's arrival question!
  const pourRes = triggerAutonomousSilentPourIn009(w);
  assert.equal(pourRes.changed, true);
  assert.equal(pourRes.audioCue, 'none', 'Iron-kettle pour in 009 remains strictly silent');
  w = pourRes.world;
  assert.equal(w.encounter009.secondCupServed, true);
  assert.equal(w.encounter009.ironKettleUsed, true);
  assert.equal(w.encounter009.silentPourOccurred, true);
  assert.equal(
    w.encounter009.stepId,
    'm009_chegada_cadeira_lado',
    'Autonomous staging must NOT erase m009_chegada_cadeira_lado'
  );

  // Arrival question ("Para quem é essa cadeira?") MUST still be visibly offered and selectable!
  const stepAfterPour = getPortal1MorningStep(w, '009');
  assert.ok(
    stepAfterPour.choices.some((c) => c.id === 'perguntar_cadeira_009'),
    'Player arrival question perguntar_cadeira_009 must stay selectable after autonomous silent pour'
  );
  const asked = advancePortal1Morning(w, '009', 'perguntar_cadeira_009');
  assert.equal(asked.changed, true);
  assert.equal(asked.world.encounter009.stepId, 'm009_bule_ferro_silencioso');
  // §7: Bode settles cleanly into calm listening once the finite silent pour finishes (never stuck in servir_cafe)
  assert.equal(w.encounter009.bodePose, 'escuta');
  assert.equal(getPortal1MorningStep(asked.world, '009').bodePose, 'escuta');
});

test('§1 Bode cloth-holding sprite is restricted strictly to cloth/napkin contexts and never shown for jars, keys, or sugar bowls', () => {
  assert.doesNotMatch(
    resolveBodePoseAsset('olhar_xicara'),
    /bode_nigredo_manipulando\.webp$/,
    'olhar_xicara must not show the burgundy cloth sprite'
  );
  assert.doesNotMatch(
    resolveBodePoseAsset('empurrar_xicara'),
    /bode_nigredo_manipulando\.webp$/,
    'empurrar_xicara must not show the burgundy cloth sprite'
  );
  assert.match(
    resolveContextualBodePoseAsset('manipular_objeto', '002'),
    /bode_nigredo_manipulando\.webp$/,
    'Cup 002 burgundy cloth manipulation legitimately uses bode_nigredo_manipulando'
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '003'),
    /bode_nigredo_manipulando\.webp$/,
    'Cup 003 jar/chalkboard context must never render the burgundy cloth sprite'
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '007'),
    /bode_nigredo_manipulando\.webp$/,
    'Cup 007 key/knife context must never render the burgundy cloth sprite'
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '008'),
    /bode_nigredo_manipulando\.webp$/,
    'Cup 008 sugar-bowl context must never render the burgundy cloth sprite'
  );
});

test('§4 Cup 006 porcelain-only inspection does not spoil the tense jaw in the mirror before mirror inspection', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '006';
  w = advancePortal1Morning(w, '006', 'comentar_disco_006').world;
  assert.equal(w.encounter006.stepId, 'm006_porcelana_espelho');
  assert.equal(w.encounter006.cupInspected, false);
  assert.equal(w.encounter006.mirrorInspected, false);

  // Inspect ONLY the porcelain cup (full exterior -> dark interior, never touched the mirror yet)
  w = rotateContrastCupIn006(w, 160).world;
  assert.equal(w.encounter006.cupInspected, true);
  assert.equal(w.encounter006.mirrorInspected, false);

  const cupOnlyBeat = getPortal1MorningStep(w, '006');
  const cupOnlyText = `${cupOnlyBeat.sensoryProse} ${cupOnlyBeat.lines.join(' ')}`;
  assert.doesNotMatch(
    cupOnlyText,
    /mandíbula|maxilar/i,
    'Observing only the porcelain cup must NOT prematurely describe the tense jaw in the mirror'
  );

  // Now inspect the mirror too (reaching the tense jaw angle) -> jaw tension becomes honestly observed
  w = orientMirrorIn006(w, 85).world;
  assert.equal(w.encounter006.mirrorInspected, true);
  const bothBeat = getPortal1MorningStep(w, '006');
  const bothText = `${bothBeat.sensoryProse} ${bothBeat.lines.join(' ')}`;
  assert.match(bothText, /mandíbula|maxilar/i);
});

test('§8 Cup 010 vocal manifestation falls back reliably to synthesis when prefetched studio bytes fail decoding', async () => {
  let oscillatorsStarted = 0;
  const noopParam = {
    value: 0,
    setValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
    linearRampToValueAtTime: () => {},
    setTargetAtTime: () => {},
  };
  const makeNode = () => ({
    connect: () => {},
    disconnect: () => {},
    gain: { ...noopParam },
    frequency: { ...noopParam },
    Q: { ...noopParam },
    delayTime: { ...noopParam },
    type: 'lowpass',
  });
  const fakeCtx = {
    currentTime: 0,
    state: 'running',
    createGain: makeNode,
    createBiquadFilter: makeNode,
    createDelay: makeNode,
    createOscillator: () => ({
      ...makeNode(),
      start: () => {
        oscillatorsStarted += 1;
      },
      stop: () => {},
    }),
    createBufferSource: () => ({
      connect: () => {},
      start: () => {},
      buffer: null,
    }),
    decodeAudioData: async () => {
      throw new Error('corrupted studio recording');
    },
  };

  const audioAny = cafeAudio as unknown as Record<string, unknown>;
  const globalAny = globalThis as unknown as { window?: unknown };
  const prevWindow = globalAny.window;
  const prevCtx = audioAny.ctx;
  const prevVoiceGain = audioAny.voiceGain;
  const prevMasterGain = audioAny.masterGain;
  const prevIsMuted = audioAny.isMuted;
  const prevIsPaused = audioAny.isPaused;
  const rawMap = audioAny.studioVoiceRawBytes as Map<string, ArrayBuffer | null>;
  const bufMap = audioAny.studioVoiceBuffers as Map<string, AudioBuffer | null>;
  const checkedSet = audioAny.studioVoiceChecked as Set<string>;
  const prevRaw = rawMap.get('nao');
  const prevBuf = bufMap.get('nao');
  const wasChecked = checkedSet.has('nao');

  try {
    globalAny.window = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    };
    audioAny.ctx = fakeCtx;
    audioAny.voiceGain = makeNode();
    audioAny.masterGain = makeNode();
    audioAny.isMuted = false;
    audioAny.isPaused = false;
    checkedSet.add('nao');
    bufMap.delete('nao');
    rawMap.set('nao', new Uint8Array([1, 2, 3, 4]).buffer);

    cafeAudio.playDoorVoice010('nao');
    await new Promise((r) => setTimeout(r, 30));

    assert.ok(
      oscillatorsStarted > 0,
      'Failed studio audio decode MUST fall back to wooden-door formant synthesis instead of going silent'
    );
    assert.equal(rawMap.get('nao'), null, 'Unreadable prefetched bytes should be cleared after decode failure');
  } finally {
    if (prevWindow === undefined) delete globalAny.window;
    else globalAny.window = prevWindow;
    audioAny.ctx = prevCtx;
    audioAny.voiceGain = prevVoiceGain;
    audioAny.masterGain = prevMasterGain;
    audioAny.isMuted = prevIsMuted;
    audioAny.isPaused = prevIsPaused;
    if (prevRaw !== undefined) rawMap.set('nao', prevRaw);
    else rawMap.delete('nao');
    if (prevBuf !== undefined) bufMap.set('nao', prevBuf);
    else bufMap.delete('nao');
    if (!wasChecked) checkedSet.delete('nao');
  }
});

test('§6 Cup 007 blocks sipping while covered by the black porcelain lid and preserves independent lid coordinates when sliding the cup', () => {
  let w = createInitialWorldState();
  w.dramaturgia.activeEpisodeId = '007';
  w.tableObjects.xicara.fill = 0.86;
  w.tableObjects.xicara.heat = 0.82;
  assert.equal(w.encounter007.blackLidOnCup, true);
  assert.equal(w.encounter007.blackLidPos, null);

  // Attempting to drink while covered MUST NOT consume any coffee
  const blockedSip = sipCoffeeInPortal1Morning(w);
  assert.equal(blockedSip.changed, false);
  assert.equal(blockedSip.audioCue, 'ceramic');
  assert.equal(blockedSip.world.tableObjects.xicara.fill, 0.86);
  assert.match(blockedSip.world.lastObservation, /tampa preta/i);

  // Removing the black lid stores its own independent oak tabletop position
  const uncovered = toggleBlackLidIn007(w);
  assert.equal(uncovered.changed, true);
  w = uncovered.world;
  assert.equal(w.encounter007.blackLidOnCup, false);
  assert.ok(w.encounter007.blackLidPos !== null && w.encounter007.blackLidPos !== undefined);
  const lidRestPos = { ...w.encounter007.blackLidPos! };

  // Sliding the cup on the oak table moves the cup WITHOUT dragging the detached black lid!
  const cupOrigX = w.tableObjects.xicara.x;
  w = nudgeCupOnOakTable(w, 42).world;
  assert.notEqual(w.tableObjects.xicara.x, cupOrigX);
  assert.deepEqual(
    w.encounter007.blackLidPos,
    lidRestPos,
    'Detached black lid must stay stationary on the oak table when the cup slides'
  );

  // Once uncovered, sipping works normally and consumes coffee
  const allowedSip = sipCoffeeInPortal1Morning(w);
  assert.equal(allowedSip.changed, true);
  assert.equal(allowedSip.audioCue, 'sip');
  assert.ok(allowedSip.world.tableObjects.xicara.fill < 0.86);

  // Returning the lid re-attaches it cleanly to the cup (blackLidPos resets to null)
  const reCovered = toggleBlackLidIn007(allowedSip.world).world;
  assert.equal(reCovered.encounter007.blackLidOnCup, true);
  assert.equal(reCovered.encounter007.blackLidPos, null);
});

test('§7 Cup 009 unifies steady-state pose to escuta across both encounter state and beat presentation after autonomous or manual silent pour', () => {
  // Path A: Autonomous silent pour on arrival
  let wAuto = createInitialWorldState();
  wAuto.dramaturgia.activeEpisodeId = '009';
  const autoPour = triggerAutonomousSilentPourIn009(wAuto);
  assert.equal(autoPour.changed, true);
  assert.equal(autoPour.world.encounter009.bodePose, 'escuta');
  assert.equal(
    getPortal1MorningStep(autoPour.world, '009').bodePose,
    'escuta',
    'Arrival beat presentation after autonomous silent pour must settle in escuta, never stay stuck in servir_cafe'
  );

  // Path B: Manual choice advancing straight into m009_bule_ferro_silencioso
  let wManual = createInitialWorldState();
  wManual.dramaturgia.activeEpisodeId = '009';
  const manualPour = advancePortal1Morning(wManual, '009', 'acompanhar_bule_ferro_009');
  assert.equal(manualPour.changed, true);
  assert.equal(manualPour.world.encounter009.bodePose, 'escuta');
  assert.equal(
    getPortal1MorningStep(manualPour.world, '009').bodePose,
    'escuta',
    'Manual silent pour steady state must agree on escuta in both encounter state and beat view'
  );
});

test('§4 Contextual Bode cloth-pose resolution verifies actual step/topic activity rather than episode number alone', () => {
  // Genuine cloth/napkin contexts legitimately show the burgundy linen cloth sprite
  assert.match(
    resolveContextualBodePoseAsset('manipular_objeto', '002', undefined, { stepId: 'm002_filtrar_luz' }),
    /bode_nigredo_manipulando\.webp$/
  );
  assert.match(
    resolveContextualBodePoseAsset('manipular_objeto', '005', undefined, { stepId: 'm005_mancha_guardanapo' }),
    /bode_nigredo_manipulando\.webp$/
  );
  assert.match(
    resolveContextualBodePoseAsset('manipular_objeto', '010', undefined, { stepId: 'm010_guardanapo_escuta' }),
    /bode_nigredo_manipulando\.webp$/
  );

  // Non-cloth steps/topics even INSIDE cloth episodes MUST fall back to a neutral pose (never show the cloth!)
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '002', undefined, { stepId: 'm002_luz_excessiva' }),
    /bode_nigredo_manipulando\.webp$/
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '002', undefined, { activeTopicId: 'colher_polida' }),
    /bode_nigredo_manipulando\.webp$/
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '005', undefined, { stepId: 'm005_apagar_quadro' }),
    /bode_nigredo_manipulando\.webp$/
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '010', undefined, { stepId: 'm010_nao' }),
    /bode_nigredo_manipulando\.webp$/
  );
  assert.doesNotMatch(
    resolveContextualBodePoseAsset('manipular_objeto', '009', undefined, { activeTopicId: 'bule_ferro' }),
    /bode_nigredo_manipulando\.webp$/
  );
});

test('§8 Cup 010 ships all three vocal MP3 files on disk and registers their honest procedural_provisional provenance', () => {
  for (const key of ['nao', 'chega', 'eu_avisei'] as const) {
    const publicRel = AUDIO_ASSET_SLOTS[key].replace(/^\//, '');
    const fullPath = path.join(process.cwd(), 'public', publicRel);
    assert.ok(fs.existsSync(fullPath), `Missing Cup 010 vocal file on disk: ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 4000, `Cup 010 vocal file ${key} must contain real audio bytes (got ${stat.size})`);
  }
  const provisionalVoices = PROVISIONAL_AUDIO_ASSETS.filter(
    (entry) => entry.key.startsWith('voice_010_') && entry.status === 'procedural_provisional'
  );
  assert.equal(provisionalVoices.length, 3);
});


