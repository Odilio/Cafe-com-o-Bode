import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAdvanceByBackdropClick,
  canRetractedBarTriggerChoice,
  resolveBeatConduction,
} from './encounterEngine';
import { getEncounter001Step } from './encounter001';
import { getEncounter002Step, getEncounter003Step } from './mornings';
import { getPortal1MorningStep } from './morningsPortal1';
import { getPortal1LateMorningStep } from './morningsPortal1Late';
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
      isManipulatingObject: false,
      isInvestigationOrExploration: false,
      paused: false,
      allUnitsRevealed: true,
    }),
    false
  );
  assert.equal(
    canAdvanceByBackdropClick({
      beatKind: 'reading_advance',
      isFreeLingering: false,
      isDwellingInSilence: false,
      isManipulatingObject: false,
      isInvestigationOrExploration: true,
      paused: false,
      allUnitsRevealed: true,
    }),
    false
  );
  assert.equal(
    canAdvanceByBackdropClick({
      beatKind: 'contemplative_observation',
      isFreeLingering: false,
      isDwellingInSilence: false,
      isManipulatingObject: false,
      isInvestigationOrExploration: false,
      paused: false,
      allUnitsRevealed: true,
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
    encounter002: { ...w002.encounter002, stepId: 'm002_explorar_colher', clothOnLamp: true },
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
      encounter005: { ...base.encounter005, stepId: 'm005_chegada', stickySugarWiped: false },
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
