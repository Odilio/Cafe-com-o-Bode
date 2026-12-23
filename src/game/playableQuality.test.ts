import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSETS } from './assets';
import { cafeAudio } from './audio';
import {
  buildDialogueUnits,
  canAddSugarFreelyInActiveEpisode,
  evaluateLightReflectionStudy002,
  moveTabletopCupFreely,
  stirFreeCoffeeOnTable,
  sweetenFreeCoffeeOnTable,
} from './livingWorld';
import {
  advanceEncounter002,
  advanceEncounter003,
  pullCorkIn003,
  rotateJarIn003,
  rotateSpoonIn002,
  setClothCoverageIn002,
} from './mornings';
import {
  advancePortal1Morning,
  eraseChalkLineIn005,
  holdWarmCupIn006,
  moveBlackLidIn007,
  orientMirrorIn006,
  rotateContrastCupIn006,
  scoopSugarIntoCupIn008,
  stepSpatialStageIn007,
  stirCoffeeIn008,
  useKeyOnCellarDoorIn007,
  wipeStickySugarIn005,
} from './morningsPortal1';
import { createInitialWorldState, hydrateWorldState } from './storage';
import { createIsolatedRevisitSession } from './visitLifecycle';

test('§1: buildDialogueUnits segments prose and multi-speaker interventions into sequential reading units', () => {
  const units = buildDialogueUnits({
    stepId: 'm001_sample',
    speaker: 'O Bode',
    sensoryProse: 'A chuva risca o vidro alto.',
    lines: [
      'A madeira guarda o calor.',
      'Você: — Eu não sabia que ainda havia café.',
      'Sempre há, para quem fica.',
    ],
    lineSpeakers: ['bode', 'protagonist', 'bode'],
    voiceKind: 'bode_speech',
  });

  assert.equal(units.length, 4);
  assert.equal(units[0].speakerRole, 'narrator');
  assert.equal(units[0].speakerLabel, 'Na mesa');
  assert.equal(units[0].isSensoryContext, true);
  assert.equal(units[1].speakerRole, 'bode');
  assert.equal(units[1].speakerLabel, 'O Bode');
  assert.equal(units[2].speakerRole, 'protagonist');
  assert.equal(units[2].speakerLabel, 'Você');
  assert.equal(units[2].text.startsWith('Você:'), false);
  assert.equal(units[3].speakerRole, 'bode');
});

test('§2 & §5: Cup 002 continuous cloth coverage adjusts glare smoothly and directly advances step', () => {
  const base = createIsolatedRevisitSession(createInitialWorldState(), '002').revisitWorld;
  const w1 = advanceEncounter002(base, 'olhar_mesa_002').world;
  const atExplore = advanceEncounter002(w1, 'perguntar_mascara_luz_002').world;
  assert.equal(atExplore.encounter002.stepId, 'm002_explorar_colher');

  const halfway = setClothCoverageIn002(atExplore, 0.45, { allowStepAdvance: true }).world;
  const studyHalf = evaluateLightReflectionStudy002(halfway, false);
  const studyRaw = evaluateLightReflectionStudy002(atExplore, false);
  assert.ok(studyHalf.glareLevel < studyRaw.glareLevel, 'Partial cloth coverage must attenuate glare');
  assert.equal(halfway.encounter002.clothOnLamp, false);
  assert.equal(halfway.encounter002.stepId, 'm002_explorar_colher');

  // Cloth alone without resolving specular angle keeps Q < 0.78; deflecting spoon + intermediate cloth confirms discovery
  const angled = rotateSpoonIn002(halfway, 42).world;
  const covered = setClothCoverageIn002(angled, 0.65, { allowStepAdvance: true }).world;
  assert.equal(covered.encounter002.clothOnLamp, true);
  assert.equal(covered.encounter002.stepId, 'm002_filtrar_luz');

  const pulledBack = setClothCoverageIn002(covered, 0.15, { allowStepAdvance: true }).world;
  assert.equal(pulledBack.encounter002.clothOnLamp, false);
  assert.equal(pulledBack.encounter002.stepId, 'm002_pano_retirado');
});

test('§2 & §6: Cup 003 cork pull directly uncorks jar & advances m003_frascos_prateleira while jar rotates smoothly', () => {
  const base = createIsolatedRevisitSession(createInitialWorldState(), '003').revisitWorld;
  const w1 = advanceEncounter003(base, 'notar_quadro_003').world;
  const w2 = advanceEncounter003(w1, 'apagar_quadro_003').world;
  const w3 = advanceEncounter003(w2, 'olhar_lousa_limpa_003').world;
  const w4 = advanceEncounter003(w3, 'perguntar_humano_003').world;
  assert.equal(w4.encounter003.stepId, 'm003_frascos_prateleira');

  const rotated = rotateJarIn003(w4, 42).world;
  assert.equal(rotated.encounter003.jarAngle, 42);

  const uncorked = pullCorkIn003(rotated, { allowStepAdvance: true });
  assert.equal(uncorked.changed, true);
  assert.equal(uncorked.audioCue, 'cork');
  assert.ok(uncorked.world.encounter003.openedJars.includes('medo_escuro'));
  assert.equal(uncorked.world.encounter003.stepId, 'm003_medo_reaparece');
});

test('§2 & §8: Cup 005 progressive napkin smear/tear & strict-order chalkboard erase advance narrative directly', () => {
  const base = createIsolatedRevisitSession(createInitialWorldState(), '005').revisitWorld;
  assert.equal(base.encounter005.stepId, 'm005_chegada');

  const partialWipe = wipeStickySugarIn005(base, { progress: 0.45, allowStepAdvance: true }).world;
  assert.equal(partialWipe.encounter005.sugarWipeProgress, 0.45);
  assert.equal(partialWipe.encounter005.napkinState, 'intact');

  const torn = wipeStickySugarIn005(partialWipe, { progress: 0.92, allowStepAdvance: true }).world;
  assert.equal(torn.encounter005.napkinState, 'torn_sticky');
  assert.equal(torn.encounter005.stepId, 'm005_mancha_guardanapo');

  const atBoard = advancePortal1Morning(torn, '005', 'olhar_quadro_sim_005').world;
  assert.equal(atBoard.encounter005.stepId, 'm005_quadro_sim');

  const e1 = eraseChalkLineIn005(atBoard, { allowStepAdvance: true }).world;
  assert.equal(e1.encounter005.chalkStage, 'minor_erased');
  assert.equal(e1.encounter005.stepId, 'm005_apagar_quadro');

  const e2 = eraseChalkLineIn005(e1, { allowStepAdvance: true }).world;
  assert.equal(e2.encounter005.chalkStage, 'erased');
  assert.equal(e2.encounter005.sugarBowlPosition, 'returned');
  assert.equal(e2.encounter005.stepId, 'm005_acucareiro_volta');
});

test('§2 & §9: Cup 006 warm-cup hold directly triggers hairline crack and vinyl stylus lift fires ONLY on crack_stop', () => {
  const base = createIsolatedRevisitSession(createInitialWorldState(), '006').revisitWorld;
  const w1 = advancePortal1Morning(base, '006', 'observar_xicara_espelho_006').world;
  const wMirror = orientMirrorIn006(rotateContrastCupIn006(w1, 160).world, 85).world;
  const w2 = advancePortal1Morning(wMirror, '006', 'notar_mandibula_006').world;
  assert.equal(w2.encounter006.stepId, 'm006_rosto_mandibula');
  assert.equal(w2.encounter006.vinylScratchActive, true);

  const beforeLiftCount = cafeAudio.getVinylStylusLiftCount();
  cafeAudio.setVinylScratchLoop(true);
  // Cleanup / pause stops must NEVER emit a stylus-lift sound
  cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
  assert.equal(cafeAudio.getVinylStylusLiftCount(), beforeLiftCount);
  cafeAudio.setVinylScratchLoop(true);
  cafeAudio.setVinylScratchLoop(false, { reason: 'pause' });
  assert.equal(cafeAudio.getVinylStylusLiftCount(), beforeLiftCount);

  // Narrative hairline crack stop MUST emit the stylus-lift sound once
  cafeAudio.setVinylScratchLoop(true);
  cafeAudio.setVinylScratchLoop(false, { reason: 'crack_stop' });
  assert.equal(cafeAudio.getVinylStylusLiftCount(), beforeLiftCount + 1);

  // Direct holdWarmCupIn006 with allowStepAdvance advances straight to m006_estalo_silencio
  const held = holdWarmCupIn006(w2, { allowStepAdvance: true });
  assert.equal(held.world.encounter006.hairlineCrackHeard, true);
  assert.equal(held.world.encounter006.vinylScratchActive, false);
  assert.equal(held.world.encounter006.stepId, 'm006_estalo_silencio');
});

test('§2 & §10: Cup 007 legacy migration backfills blackLidPos, lid drag uncovers cup, 3-stage walk & key-to-lock work cleanly', () => {
  // Legacy save where blackLidOnCup === false without blackLidPos
  const legacyRaw = createIsolatedRevisitSession(createInitialWorldState(), '007').revisitWorld;
  const corrupted = {
    ...legacyRaw,
    encounter007: {
      ...legacyRaw.encounter007,
      blackLidOnCup: false,
      blackLidPos: undefined,
    },
  };
  const migrated = hydrateWorldState(corrupted);
  assert.ok(migrated.encounter007.blackLidPos, 'Legacy Cup 007 save must backfill blackLidPos');
  assert.ok(
    Math.hypot(
      migrated.encounter007.blackLidPos!.x - migrated.tableObjects.xicara.x,
      migrated.encounter007.blackLidPos!.y - migrated.tableObjects.xicara.y
    ) > 40,
    'Detached blackLidPos must rest beside the cup'
  );

  // Dragging lid off cup directly advances m007_chegada_faca -> m007_tampa_preta
  const dragged = moveBlackLidIn007(legacyRaw, 740, 480, { allowStepAdvance: true });
  assert.equal(dragged.world.encounter007.blackLidOnCup, false);
  assert.equal(dragged.world.encounter007.stepId, 'm007_tampa_preta');

  // Advance to key & cellar recognition, then test 3-stage spatial walk table -> hall_mid -> cellar_threshold -> key use on lock
  const withKey = advancePortal1Morning(dragged.world, '007', 'receber_chave_007').world;
  const atThreshold = advancePortal1Morning(withKey, '007', 'caminhar_limiar_007').world;

  const wTable = stepSpatialStageIn007(atThreshold, 'table').world;
  assert.equal(wTable.encounter007.spatialStage, 'table');

  const wHall = stepSpatialStageIn007(wTable, 'hall_mid').world;
  assert.equal(wHall.encounter007.spatialStage, 'hall_mid');
  assert.equal(wHall.encounter007.spatialZone, 'table');

  const wDoor = stepSpatialStageIn007(wHall, 'cellar_threshold').world;
  assert.equal(wDoor.encounter007.spatialStage, 'cellar_threshold');
  assert.equal(wDoor.encounter007.spatialZone, 'cellar_threshold');

  const atDecision = advancePortal1Morning(wDoor, '007', 'reconhecer_limiar_007').world;
  const keyed = useKeyOnCellarDoorIn007(atDecision);
  assert.equal(keyed.world.encounter007.keyUsed, true);
  assert.equal(keyed.world.encounter007.outcome, 'approached_latch');
  assert.equal(keyed.world.encounter007.stepId, 'm007_silencio_livre');
});

test('§11 & §14: Cup 008 sugar scoop/stir works directly, empty cup rejects sugar, and free coffee prep respects narrative constraints', () => {
  const w008 = createIsolatedRevisitSession(createInitialWorldState(), '008').revisitWorld;
  assert.equal(canAddSugarFreelyInActiveEpisode(w008), false, 'Before sugar bowl arrives, sugar is unavailable in 008');

  // Advance Cup 008 until the sugar bowl arrives
  const w1 = advancePortal1Morning(w008, '008', 'primeiro_gole_008').world;
  const w2 = advancePortal1Morning(w1, '008', 'responder_entender_008').world;
  const w3 = advancePortal1Morning(w2, '008', 'segundo_gole_008').world;
  const wBowl = advancePortal1Morning(w3, '008', 'olhar_acucareiro_008').world;
  assert.equal(wBowl.encounter008.stepId, 'm008_acucareiro_chega');
  assert.equal(wBowl.encounter008.sugarBowlArrived, true);

  const scooped = scoopSugarIntoCupIn008(wBowl, { allowStepAdvance: true });
  assert.equal(scooped.changed, true);
  assert.equal(scooped.world.encounter008.sugarScoopsAdded, 1);
  assert.equal(scooped.world.encounter008.sweetenerChoice, 'sweetened');
  assert.equal(scooped.world.encounter008.stepId, 'm008_silencio_livre');

  const stirred = stirCoffeeIn008(scooped.world);
  assert.equal(stirred.world.encounter008.stirCount, 1);

  // Free coffee prep in Cup 009 works when cup has coffee and refuses empty cup
  const w009 = createIsolatedRevisitSession(createInitialWorldState(), '009').revisitWorld;
  assert.equal(canAddSugarFreelyInActiveEpisode(w009), true);
  const sweetened = sweetenFreeCoffeeOnTable(w009);
  assert.equal(sweetened.changed, true);
  assert.equal(sweetened.world.tableObjects.xicara.sugarScoops, 1);

  const stirredFree = stirFreeCoffeeOnTable(sweetened.world);
  assert.equal(stirredFree.changed, true);
  assert.equal(stirredFree.world.tableObjects.xicara.stirred, true);

  const emptyCupWorld = {
    ...w009,
    tableObjects: {
      ...w009.tableObjects,
      xicara: { ...w009.tableObjects.xicara, fill: 0 },
    },
  };
  assert.equal(sweetenFreeCoffeeOnTable(emptyCupWorld).changed, false);

  // Free tabletop cup drag moves coordinates cleanly and leaves coffee rings on oak
  const moved = moveTabletopCupFreely(w009, 520, 410);
  assert.equal(moved.moved, true);
  assert.equal(moved.world.tableObjects.xicara.x, 520);
  assert.equal(moved.world.tableObjects.xicara.y, 410);
});

test('§13: Spatial proximity voice acoustics clearly differentiate table vs behind_chair_door', () => {
  const atTable = cafeAudio.getSpatialVoiceAcoustics('table');
  const atDoor = cafeAudio.getSpatialVoiceAcoustics('behind_chair_door');
  assert.ok(atDoor.lowpassHz > atTable.lowpassHz, 'Proximity to low door must open acoustic clarity');
  assert.ok(atDoor.gainMultiplier > atTable.gainMultiplier, 'Proximity to low door must increase acoustic presence');
  assert.equal(ASSETS.cadeiraAdulta004.includes('cadeira_pequena'), false);
});
