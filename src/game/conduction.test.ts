import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAdvanceByBackdropClick,
  canRetractedBarTriggerChoice,
  resolveBeatConduction,
} from './encounterEngine';
import { getEncounter001Step } from './encounter001';
import { getEncounter002Step, getEncounter003Step, getEncounter014Step, sipCupIn014 } from './mornings';
import { getPortal1MorningStep, stepSpatialStageIn007 } from './morningsPortal1';
import { getPortal1LateMorningStep, toggleDoorPerspectiveIn011 } from './morningsPortal1Late';
import { createInitialWorldState } from './storage';

test('Item 1 & 3: resolveBeatConduction classifies Cup 011 bowl+cloth and Cup 015 knife+ask-Bode as material_action, NOT personal_decision', () => {
  const base = createInitialWorldState();

  // Cup 011 m011_tigela_pano has 2 complementary material actions (bowl + cloth)
  const beat011 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '011' },
      encounter011: {
        ...base.encounter011,
        stepId: 'm011_tigela_pano',
        bowlPlacedNearDoor: false,
        clothPlacedBesideBowl: false,
      },
    },
    '011'
  );
  const cond011 = resolveBeatConduction(beat011);
  assert.equal(cond011.beatKind, 'material_action');
  assert.equal(cond011.conductionOwner, 'player_action');
  assert.equal(cond011.isPersonalDecision, false);
  assert.equal(cond011.visibleDialogueChoices.length, 0);
  assert.equal(cond011.shouldAutoRetractAfterReading, true);

  // Cup 015 m015_tensao_corda has knife cut (world_action) + ask Bode (dialogue)
  const beat015 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '015' },
      encounter015: {
        ...base.encounter015,
        stepId: 'm015_tensao_corda',
      },
    },
    '015'
  );
  const cond015 = resolveBeatConduction(beat015);
  assert.equal(cond015.beatKind, 'material_action');
  assert.equal(cond015.conductionOwner, 'player_action');
  assert.equal(cond015.isPersonalDecision, false);
  assert.deepEqual(
    cond015.visibleDialogueChoices.map((c) => c.id),
    ['c015_pedir_ajuda_bode']
  );
  assert.equal(cond015.shouldAutoRetractAfterReading, true);
});

test('Item 4: Retracted dialogue bar never triggers choice advance when unread literary units remain', () => {
  assert.equal(
    canRetractedBarTriggerChoice({
      allUnitsRevealed: false,
      beatKind: 'reading_advance',
      visibleDialogueChoicesCount: 1,
      hasAutonomousAdvance: false,
    }),
    false
  );
  assert.equal(
    canRetractedBarTriggerChoice({
      allUnitsRevealed: true,
      beatKind: 'reading_advance',
      visibleDialogueChoicesCount: 1,
      hasAutonomousAdvance: false,
    }),
    true
  );
  assert.equal(
    canRetractedBarTriggerChoice({
      allUnitsRevealed: true,
      beatKind: 'reading_advance',
      visibleDialogueChoicesCount: 1,
      hasAutonomousAdvance: true,
    }),
    false
  );
  assert.equal(
    canRetractedBarTriggerChoice({
      allUnitsRevealed: true,
      beatKind: 'personal_decision',
      visibleDialogueChoicesCount: 2,
      hasAutonomousAdvance: false,
    }),
    false
  );
  assert.equal(
    canRetractedBarTriggerChoice({
      allUnitsRevealed: true,
      beatKind: 'material_action',
      visibleDialogueChoicesCount: 1,
      hasAutonomousAdvance: false,
    }),
    false
  );
});

test('Item 6: Backdrop clicks never advance dialogue during material actions, investigation, or contemplative observation', () => {
  assert.equal(
    canAdvanceByBackdropClick({
      beatKind: 'material_action',
      isFreeLingering: false,
      isDwellingInSilence: false,
      isHallContemplation: false,
      isManipulatingObject: false,
      isInvestigationOrExploration: false,
      overlayOpen: false,
      isLastUnit: true,
      unitFullyRevealed: true,
      choicesCount: 1,
      paused: false,
    }),
    false
  );
  assert.equal(
    canAdvanceByBackdropClick({
      beatKind: 'reading_advance',
      isFreeLingering: false,
      isDwellingInSilence: false,
      isHallContemplation: false,
      isManipulatingObject: false,
      isInvestigationOrExploration: true,
      overlayOpen: false,
      isLastUnit: true,
      unitFullyRevealed: true,
      choicesCount: 1,
      paused: false,
    }),
    false
  );
  assert.equal(
    canAdvanceByBackdropClick({
      beatKind: 'contemplative_observation',
      isFreeLingering: false,
      isDwellingInSilence: false,
      isHallContemplation: false,
      isManipulatingObject: false,
      isInvestigationOrExploration: false,
      overlayOpen: false,
      isLastUnit: true,
      unitFullyRevealed: true,
      choicesCount: 1,
      paused: false,
    }),
    false
  );
});

test('Item 9: Cup 001 conducts vapor stairs and Bode gaze shift autonomously, and door observation directly', () => {
  const base = createInitialWorldState();

  const vaporBeat = getEncounter001Step({
    ...base,
    encounter001: { ...base.encounter001, stepId: 'mov6_escutar_trono' },
  });
  const vaporCond = resolveBeatConduction(vaporBeat);
  assert.equal(vaporCond.conductionOwner, 'environment_event');
  assert.equal(vaporCond.autonomousAdvanceChoiceId, 'olhar_xicara_vapor');
  assert.equal(vaporCond.visibleDialogueChoices.length, 0);

  const gazeBeat = getEncounter001Step({
    ...base,
    encounter001: { ...base.encounter001, stepId: 'mov7_vapor_escada', steamStaircaseActive: true },
  });
  const gazeCond = resolveBeatConduction(gazeBeat);
  assert.equal(gazeCond.conductionOwner, 'bode_action');
  assert.equal(gazeCond.autonomousAdvanceChoiceId, 'seguir_olhar_bode');
  assert.equal(gazeCond.visibleDialogueChoices.length, 0);

  const doorBeat = getEncounter001Step({
    ...base,
    encounter001: { ...base.encounter001, stepId: 'mov7_olhar_porta', steamStaircaseActive: true },
  });
  const doorCond = resolveBeatConduction(doorBeat);
  assert.equal(doorCond.conductionOwner, 'player_action');
  assert.equal(doorCond.beatKind, 'material_action');
  assert.equal(doorCond.shouldAutoRetractAfterReading, true);
});

test('Item 10: Cup 002 removes redundant confirmation button after filtering light and conducts lamp oscillation autonomously', () => {
  const base = createInitialWorldState();
  const w002 = { ...base, dramaturgia: { ...base.dramaturgia, activeEpisodeId: '002' as const } };

  const exploreUnfiltered = getEncounter002Step({
    ...w002,
    encounter002: { ...w002.encounter002, stepId: 'm002_explorar_colher', clothOnLamp: false },
  });
  const cUnfiltered = resolveBeatConduction(exploreUnfiltered);
  assert.equal(cUnfiltered.conductionOwner, 'player_action');
  assert.equal(cUnfiltered.shouldAutoRetractAfterReading, true);
  // Only the genuine dialogue request to Bode remains as speech, never a duplicate "Posicionar pano" button
  assert.deepEqual(
    cUnfiltered.visibleDialogueChoices.map((c) => c.id),
    ['pedir_bode_pano_002']
  );

  const exploreFiltered = getEncounter002Step({
    ...w002,
    tableObjects: {
      ...w002.tableObjects,
      colher: { ...w002.tableObjects.colher, angle: 48 },
    },
    encounter002: {
      ...w002.encounter002,
      stepId: 'm002_explorar_colher',
      clothOnLamp: true,
      clothCoverage: 0.65,
    },
  });
  const cFiltered = resolveBeatConduction(exploreFiltered);
  assert.equal(cFiltered.conductionOwner, 'environment_event');
  assert.equal(cFiltered.autonomousAdvanceChoiceId, 'observar_luz_filtrada_002');

  const flickerBeat = getEncounter002Step({
    ...w002,
    encounter002: { ...w002.encounter002, stepId: 'm002_comparacao' },
  });
  const cFlicker = resolveBeatConduction(flickerBeat);
  assert.equal(cFlicker.conductionOwner, 'environment_event');
  assert.equal(cFlicker.autonomousAdvanceChoiceId, 'devolver_pano_mesa_002');
});

test('Item 11: Cup 003 Bode autonomously erases chalkboard words, writes Medo label, and shelves the jar', () => {
  const base = createInitialWorldState();
  const w003 = { ...base, dramaturgia: { ...base.dramaturgia, activeEpisodeId: '003' as const } };

  const chalkBeat = getEncounter003Step({
    ...w003,
    encounter003: {
      ...w003.encounter003,
      stepId: 'm003_quadro_palavras',
      chalkBoardStage: 'written',
      chalkWordsErased: false,
    },
  });
  assert.equal(resolveBeatConduction(chalkBeat).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(chalkBeat).autonomousAdvanceChoiceId, 'apagar_quadro_003');

  const labelBeat = getEncounter003Step({
    ...w003,
    encounter003: { ...w003.encounter003, stepId: 'm003_nome_dito' },
  });
  assert.equal(resolveBeatConduction(labelBeat).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(labelBeat).autonomousAdvanceChoiceId, 'acompanhar_rotulo_003');

  const shelfBeat = getEncounter003Step({
    ...w003,
    encounter003: { ...w003.encounter003, stepId: 'm003_rotulo_medo' },
  });
  assert.equal(resolveBeatConduction(shelfBeat).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(shelfBeat).autonomousAdvanceChoiceId, 'observar_bode_guardar_003');
});

test('Item 12, 13 & 14: Cup 004 autonomous cat/saucer, Cup 005 direct wipe/erase vs genuine coffee choice, Cup 006 direct porcelain + autonomous vinyl silence', () => {
  const base = createInitialWorldState();

  // Cup 004
  const catBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '004' },
      encounter004: { ...base.encounter004, stepId: 'm004_pires_gato' },
    },
    '004'
  );
  assert.equal(resolveBeatConduction(catBeat).conductionOwner, 'environment_event');
  assert.equal(resolveBeatConduction(catBeat).autonomousAdvanceChoiceId, 'olhar_segunda_xicara_004');

  // Cup 005: direct sugar wipe is player_action (no command button list); coffee choice is genuine personal_decision
  const wipeBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '005' },
      encounter005: { ...base.encounter005, stepId: 'm005_chegada' },
    },
    '005'
  );
  const wipeCond = resolveBeatConduction(wipeBeat);
  assert.equal(wipeCond.conductionOwner, 'player_action');
  assert.equal(wipeCond.isPersonalDecision, false);
  // Napkin wipe command is performed directly on the table; only genuine spoken remark remains in dialogue
  assert.deepEqual(
    wipeCond.visibleDialogueChoices.map((c) => c.id),
    ['pedir_bode_limpar_005']
  );
  assert.equal(wipeCond.shouldAutoRetractAfterReading, true);

  const coffeeDecisionBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '005' },
      encounter005: { ...base.encounter005, stepId: 'm005_acucareiro_volta' },
    },
    '005'
  );
  const coffeeDecisionCond = resolveBeatConduction(coffeeDecisionBeat);
  assert.equal(coffeeDecisionCond.conductionOwner, 'personal_decision');
  assert.equal(coffeeDecisionCond.isPersonalDecision, true);
  assert.equal(coffeeDecisionCond.visibleDialogueChoices.length, 2);

  // Cup 006: porcelain/mirror is direct player_action; estalo/silencio is autonomous environment_event
  const porcelainBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '006' },
      encounter006: { ...base.encounter006, stepId: 'm006_porcelana_espelho' },
    },
    '006'
  );
  const porcelainCond = resolveBeatConduction(porcelainBeat);
  assert.equal(porcelainCond.conductionOwner, 'player_action');
  assert.equal(porcelainCond.shouldAutoRetractAfterReading, true);

  const silenceBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '006' },
      tableObjects: {
        ...base.tableObjects,
        xicara: { ...base.tableObjects.xicara, fill: 0.74, heat: 0.76 },
      },
      encounter006: { ...base.encounter006, stepId: 'm006_estalo_silencio' },
    },
    '006'
  );
  const silenceCond = resolveBeatConduction(silenceBeat);
  assert.equal(silenceCond.conductionOwner, 'environment_event');
  assert.equal(silenceCond.autonomousAdvanceChoiceId, 'sentir_calor_real_006');
});

test('Item 15 & 16: Cup 007 walks directly to threshold without command sequence; Cup 008 preserves simplicity', () => {
  const base = createInitialWorldState();

  // Cup 007: lid removal is direct player_action (only genuine spoken question remains in dialogue),
  // Bode key presentation is bode_action, walking to threshold advances step directly
  const lidBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '007' },
      encounter007: { ...base.encounter007, stepId: 'm007_chegada_faca', blackLidOnCup: true },
    },
    '007'
  );
  const lidCond = resolveBeatConduction(lidBeat);
  assert.equal(lidCond.conductionOwner, 'player_action');
  assert.deepEqual(
    lidCond.visibleDialogueChoices.map((c) => c.id),
    ['perguntar_tampa_007']
  );

  const steamBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '007' },
      encounter007: { ...base.encounter007, stepId: 'm007_tampa_preta', blackLidOnCup: false },
    },
    '007'
  );
  assert.equal(resolveBeatConduction(steamBeat).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(steamBeat).autonomousAdvanceChoiceId, 'receber_chave_007');

  const keyWorld = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '007' as const },
    encounter007: {
      ...base.encounter007,
      stepId: 'm007_chave_enferrujada' as const,
      blackLidOnCup: false,
      darkSteamObserved: true,
      doorRecognized: true,
      keyPresented: true,
      spatialStage: 'table' as const,
    },
  };
  assert.equal(resolveBeatConduction(getPortal1MorningStep(keyWorld, '007')).visibleDialogueChoices.length, 0);
  const atHall = stepSpatialStageIn007(keyWorld, 'hall_mid').world;
  const atThreshold = stepSpatialStageIn007(atHall, 'cellar_threshold').world;
  assert.equal(atThreshold.encounter007.stepId, 'm007_limiar_porta');

  const latchBeat = getPortal1MorningStep(
    {
      ...atThreshold,
      encounter007: { ...atThreshold.encounter007, stepId: 'm007_decisao_limiar' },
    },
    '007'
  );
  const latchCond = resolveBeatConduction(latchBeat);
  assert.equal(latchCond.conductionOwner, 'player_action');
  assert.deepEqual(
    latchCond.visibleDialogueChoices.map((c) => c.id),
    ['recuar_limiar_007']
  );

  // Cup 008: Bode brings sugar bowl autonomously; sweetening is direct on table while pure/leave-as-is remain genuine dialogue choices
  const bitterBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '008' },
      encounter008: { ...base.encounter008, stepId: 'm008_segundo_gole' },
    },
    '008'
  );
  assert.equal(resolveBeatConduction(bitterBeat).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(bitterBeat).autonomousAdvanceChoiceId, 'olhar_acucareiro_008');

  const sugarChoiceBeat = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '008' },
      tableObjects: {
        ...base.tableObjects,
        xicara: { ...base.tableObjects.xicara, fill: 0.72 },
      },
      encounter008: { ...base.encounter008, stepId: 'm008_acucareiro_chega', sugarBowlArrived: true },
    },
    '008'
  );
  const sugarCond = resolveBeatConduction(sugarChoiceBeat);
  assert.equal(sugarCond.conductionOwner, 'personal_decision');
  assert.deepEqual(
    sugarCond.visibleDialogueChoices.map((c) => c.id),
    ['manter_puro_008', 'deixar_como_esta_008']
  );
});

test('Item 17 & 18: Cup 009 autonomous Bode service + creak; Cup 010 autonomous 5 acoustic events', () => {
  const base = createInitialWorldState();

  const bule009 = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '009' },
      encounter009: { ...base.encounter009, stepId: 'm009_chegada_cadeira_lado' },
    },
    '009'
  );
  assert.equal(resolveBeatConduction(bule009).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(bule009).autonomousAdvanceChoiceId, 'acompanhar_bule_ferro_009');

  const steam009 = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '009' },
      encounter009: { ...base.encounter009, stepId: 'm009_bule_ferro_silencioso' },
    },
    '009'
  );
  assert.equal(resolveBeatConduction(steam009).conductionOwner, 'environment_event');
  assert.equal(resolveBeatConduction(steam009).autonomousAdvanceChoiceId, 'escutar_silencio_009');

  const creak009 = getPortal1MorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '009' },
      encounter009: { ...base.encounter009, stepId: 'm009_silencio_rangido' },
    },
    '009'
  );
  assert.equal(resolveBeatConduction(creak009).conductionOwner, 'environment_event');
  assert.equal(resolveBeatConduction(creak009).autonomousAdvanceChoiceId, 'respeitar_vazio_009');

  // Cup 010: all 5 acoustic events unfold autonomously as environment_event,
  // while genuine spoken reactions remain available where authored (Item 4)
  const acousticSteps010: Array<[string, string, string[]]> = [
    ['m010_chegada_porta_atras', 'escutar_arranhao_010', ['perguntar_porta_baixa_010']],
    ['m010_arranhao', 'escutar_nao_010', []],
    ['m010_nao', 'escutar_chega_010', ['reagir_nao_010']],
    ['m010_chega', 'escutar_eu_avisei_010', []],
    ['m010_eu_avisei', 'escutar_ultima_batida_010', ['perguntar_obedecer_010']],
  ];
  for (const [stepId, expectedAutoChoice, expectedSpokenIds] of acousticSteps010) {
    const beat = getPortal1MorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '010' },
        encounter010: { ...base.encounter010, stepId: stepId as typeof base.encounter010.stepId },
      },
      '010'
    );
    const cond = resolveBeatConduction(beat);
    assert.equal(cond.conductionOwner, 'environment_event', `Cup 010 ${stepId}`);
    assert.equal(cond.autonomousAdvanceChoiceId, expectedAutoChoice, `Cup 010 ${stepId}`);
    assert.deepEqual(
      cond.visibleDialogueChoices.map((c) => c.id),
      expectedSpokenIds,
      `Cup 010 ${stepId} preserved genuine spoken choices`
    );
  }
});

test('Item 19, 20 & 21: Cup 011 perspective-driven retreat/space, Cup 012 autonomous boundary consequence, Cup 013 direct sugar/bell + free decision', () => {
  const base = createInitialWorldState();

  // Cup 011: m011_aproximacao_espaco hides abrupt/retreat buttons from dialogue — perspective IS the action
  const space011 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '011' },
      encounter011: {
        ...base.encounter011,
        stepId: 'm011_aproximacao_espaco',
        doorPerspectiveActive: true,
        bowlPlacedNearDoor: true,
        clothPlacedBesideBowl: true,
        bowlSurface: 'floor',
        clothSurface: 'floor',
        bowlFloorPos: { x: 66, y: 78 },
        clothFloorPos: { x: 54, y: 80 },
      },
    },
    '011'
  );
  const spaceCond011 = resolveBeatConduction(space011);
  assert.equal(spaceCond011.conductionOwner, 'player_action');
  assert.equal(spaceCond011.visibleDialogueChoices.length, 0);

  // Returning to table perspective directly transitions into m011_animal_bebe with gaveSpace = true
  const steppedBack = toggleDoorPerspectiveIn011(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '011' },
      encounter011: {
        ...base.encounter011,
        stepId: 'm011_aproximacao_espaco',
        doorPerspectiveActive: true,
        bowlPlacedNearDoor: true,
        clothPlacedBesideBowl: true,
        bowlSurface: 'floor',
        clothSurface: 'floor',
        bowlFloorPos: { x: 66, y: 78 },
        clothFloorPos: { x: 54, y: 80 },
      },
    },
    false
  ).world;
  assert.equal(steppedBack.encounter011.stepId, 'm011_animal_bebe');
  assert.equal(steppedBack.encounter011.gaveSpace, true);

  // Cup 012: after cup hits salt boundary, flame & voice unfold autonomously without extra button
  const boundary012 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '012' },
      encounter012: { ...base.encounter012, stepId: 'm012_xicara_fronteira' },
    },
    '012'
  );
  assert.equal(resolveBeatConduction(boundary012).conductionOwner, 'environment_event');
  assert.equal(resolveBeatConduction(boundary012).autonomousAdvanceChoiceId, 'c012_ouvir_bode');

  // Cup 013: reaching for sugar is direct world action; silence after bell flows autonomously; final choice is genuine personal_decision
  const start013 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '013' },
      encounter013: { ...base.encounter013, stepId: 'm013_chegada_acucareiro' },
    },
    '013'
  );
  assert.equal(resolveBeatConduction(start013).conductionOwner, 'player_action');
  assert.equal(resolveBeatConduction(start013).visibleDialogueChoices.length, 0);

  const decision013 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '013' },
      encounter013: { ...base.encounter013, stepId: 'm013_hoje_nao' },
    },
    '013'
  );
  assert.equal(resolveBeatConduction(decision013).conductionOwner, 'personal_decision');
  assert.equal(resolveBeatConduction(decision013).visibleDialogueChoices.length, 2);
});

test('Item 22, 23, 24 & 25: Cup 014 direct rim vs spoken cup request, Cup 015 autonomous Bode cleanup, Cup 016 no auto-Medo button, Cup 017 autonomous Bode interventions', () => {
  const base = createInitialWorldState();

  // Cup 014: m014_decisao_uso surfaces ONLY asking Bode for another cup in dialogue; direct sipping resolves from physical rim angle
  const w014Dec = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '014' as const },
    tableObjects: {
      ...base.tableObjects,
      xicara: { ...base.tableObjects.xicara, fill: 0.9 },
    },
    encounter014: {
      ...base.encounter014,
      stepId: 'm014_decisao_uso' as const,
      markExamined: true,
      intactRimFound: true,
      cupAngle: 180,
    },
  };
  const cond014 = resolveBeatConduction(getEncounter014Step(w014Dec));
  assert.equal(cond014.conductionOwner, 'player_action');
  assert.deepEqual(
    cond014.visibleDialogueChoices.map((c) => c.id),
    ['decidir_outra_xicara_014']
  );
  const directSip014 = sipCupIn014(w014Dec);
  assert.equal(directSip014.changed, true);
  assert.equal(directSip014.world.encounter014.orientationDecision, 'intact_rim');
  assert.equal(directSip014.world.encounter014.stepId, 'm014_fechamento');

  // Cup 015: m015_xicara_livre while !bodePutKnifeAway is autonomous bode_action (zero "Aguardar o Bode..." button!)
  const cleanup015 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '015' },
      encounter015: {
        ...base.encounter015,
        stepId: 'm015_xicara_livre',
        cordCut: true,
        cupMovedFreelyAfterCut: true,
        bodePutKnifeAway: false,
        bodeKnifeStage: 'cleaning',
      },
    },
    '015'
  );
  const cond015Clean = resolveBeatConduction(cleanup015);
  assert.equal(cond015Clean.conductionOwner, 'bode_action');
  assert.equal(cond015Clean.autonomousAdvanceChoiceId, 'c015_aguardar_faca');
  assert.equal(cond015Clean.visibleDialogueChoices.length, 0);

  // Cup 016: cellar shelf never surfaces an auto-select Medo button before real lantern discovery
  const shelf016 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '016' },
      encounter016: {
        ...base.encounter016,
        stepId: 'm016_prateleira_porao',
        descentView: 'cellar_steps',
        lanternLit: true,
        stepsIlluminated: true,
        shelfIlluminated: true,
        inspectedShelfItems: [],
      },
    },
    '016'
  );
  const cond016Shelf = resolveBeatConduction(shelf016);
  assert.equal(cond016Shelf.conductionOwner, 'player_action');
  assert.equal(cond016Shelf.visibleDialogueChoices.length, 0);

  // Cup 017: Bode's interventions (rotating marked cup, shifting adult chair) unfold autonomously as bode_action
  const arrival017 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '017' },
      encounter017: { ...base.encounter017, stepId: 'm017_chegada_fileira' },
    },
    '017'
  );
  assert.equal(resolveBeatConduction(arrival017).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(arrival017).autonomousAdvanceChoiceId, 'c017_aproximar_mesa');

  const shift017 = getPortal1LateMorningStep(
    {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '017' },
      encounter017: {
        ...base.encounter017,
        stepId: 'm017_xicara_marcada',
        markedCupRotated: true,
      },
    },
    '017'
  );
  assert.equal(resolveBeatConduction(shift017).conductionOwner, 'bode_action');
  assert.equal(resolveBeatConduction(shift017).autonomousAdvanceChoiceId, 'c017_ouvir_voz_porta');
});

test('v50 Items 3, 4 & 8: Single stagingAuthority eliminates competing clocks, preserves genuine conversation, and gives Cup 001 devil question living rhythm', () => {
  const base = createInitialWorldState();

  // Item 3: Cup 003 chalkboard erase -> scene is sole clock authority
  const chalk003 = resolveBeatConduction(
    getEncounter003Step({
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '003' },
      encounter003: {
        ...base.encounter003,
        stepId: 'm003_quadro_palavras',
        chalkBoardStage: 'written',
        chalkWordsErased: false,
      },
    })
  );
  assert.equal(chalk003.stagingAuthority, 'scene');
  assert.equal(chalk003.dialogueOwnsAutonomousTimer, false);

  // Item 3 & 4: Cup 009 arrival (unserved -> scene owns silent pour clock) AND preserves genuine spoken question
  const arrival009 = resolveBeatConduction(
    getPortal1MorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '009' },
        encounter009: {
          ...base.encounter009,
          stepId: 'm009_chegada_cadeira_lado',
          secondCupServed: false,
        },
      },
      '009'
    )
  );
  assert.equal(arrival009.stagingAuthority, 'scene');
  assert.equal(arrival009.dialogueOwnsAutonomousTimer, false);
  assert.deepEqual(
    arrival009.visibleDialogueChoices.map((c) => c.id),
    ['perguntar_cadeira_009']
  );

  // Cup 009 silent pour beat (uncreaked -> scene owns creak clock) AND preserves "Não fez som nenhum."
  const silentPour009 = resolveBeatConduction(
    getPortal1MorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '009' },
        encounter009: {
          ...base.encounter009,
          stepId: 'm009_bule_ferro_silencioso',
          secondCupServed: true,
          chairCreaked: false,
        },
      },
      '009'
    )
  );
  assert.equal(silentPour009.stagingAuthority, 'scene');
  assert.equal(silentPour009.dialogueOwnsAutonomousTimer, false);
  assert.deepEqual(
    silentPour009.visibleDialogueChoices.map((c) => c.id),
    ['comentar_sem_som_009']
  );

  // Cup 009 chair creak beat preserves "Deixar esse lugar aberto não é perder o controle da mesa?"
  const creak009 = resolveBeatConduction(
    getPortal1MorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '009' },
        encounter009: {
          ...base.encounter009,
          stepId: 'm009_silencio_rangido',
          secondCupServed: true,
          chairCreaked: true,
        },
      },
      '009'
    )
  );
  assert.equal(creak009.dialogueOwnsAutonomousTimer, true);
  assert.deepEqual(
    creak009.visibleDialogueChoices.map((c) => c.id),
    ['perguntar_controle_009']
  );

  // Item 3: Cup 010 active listening session hands clock authority to MorningEncounterView on m010_arranhao & m010_chega
  for (const stepId of ['m010_arranhao', 'm010_chega'] as const) {
    const c010 = resolveBeatConduction(
      getPortal1MorningStep(
        {
          ...base,
          dramaturgia: { ...base.dramaturgia, activeEpisodeId: '010' },
          encounter010: {
            ...base.encounter010,
            stepId,
            listeningSessionActive: true,
          },
        },
        '010'
      )
    );
    assert.equal(c010.stagingAuthority, 'scene');
    assert.equal(c010.dialogueOwnsAutonomousTimer, false);
  }

  // Item 3: Cup 015 knife cleaning hands clock authority to Portal1LateStageProps
  const clean015 = resolveBeatConduction(
    getPortal1LateMorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '015' },
        encounter015: {
          ...base.encounter015,
          stepId: 'm015_xicara_livre',
          cordCut: true,
          cupMovedFreelyAfterCut: true,
          bodePutKnifeAway: false,
          bodeKnifeStage: 'cleaning',
        },
      },
      '015'
    )
  );
  assert.equal(clean015.stagingAuthority, 'scene');
  assert.equal(clean015.dialogueOwnsAutonomousTimer, false);

  // Item 4: Genuine spoken choices preserved alongside autonomous events in Cups 002, 007, 008
  const comp002 = resolveBeatConduction(
    getEncounter002Step({
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '002' },
      encounter002: { ...base.encounter002, stepId: 'm002_comparacao' },
    })
  );
  assert.deepEqual(
    comp002.visibleDialogueChoices.map((c) => c.id),
    ['permanecer_manha_002']
  );

  const steam007 = resolveBeatConduction(
    getPortal1MorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '007' },
        encounter007: { ...base.encounter007, stepId: 'm007_tampa_preta', blackLidOnCup: false },
      },
      '007'
    )
  );
  assert.deepEqual(
    steam007.visibleDialogueChoices.map((c) => c.id),
    ['perguntar_porao_007']
  );

  const bitter008 = resolveBeatConduction(
    getPortal1MorningStep(
      {
        ...base,
        dramaturgia: { ...base.dramaturgia, activeEpisodeId: '008' },
        encounter008: { ...base.encounter008, stepId: 'm008_segundo_gole' },
      },
      '008'
    )
  );
  assert.deepEqual(
    bitter008.visibleDialogueChoices.map((c) => c.id),
    ['comentar_segundo_gole_008']
  );

  // Item 8: Cup 001 "Você é o diabo?" conducts Bode's response autonomously without a dry "Aguardar" button
  const devilQ = resolveBeatConduction(
    getEncounter001Step({
      ...base,
      encounter001: { ...base.encounter001, stepId: 'mov3_pergunta_diabo' },
    })
  );
  assert.equal(devilQ.conductionOwner, 'bode_action');
  assert.equal(devilQ.autonomousAdvanceChoiceId, 'perguntar_diabo');
  assert.equal(devilQ.visibleDialogueChoices.length, 0);
});

