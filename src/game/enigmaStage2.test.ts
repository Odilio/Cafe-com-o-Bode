import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyEpisodeAction,
  canEnterRuptura1Chamber,
  enterEpisode,
} from './dramaturgia';
import { evaluateLightReflectionStudy002, moveTabletopCupFreely } from './livingWorld';
import {
  advanceEncounter002,
  advanceEncounter003,
  evaluateThreeElementState003,
  observeElementIn003,
  pullCorkIn003,
  rotateSpoonIn002,
  setClothCoverageIn002,
  touchCrackIn003,
} from './mornings';
import {
  advancePortal1Morning,
  CUP004_MIN_SEPARATION_DIST,
  evaluateCup007SpatialState,
  inspectSecondCupIn004,
  moveSecondCupIn004,
  observeCellarDoorFromTableIn007,
  orientMirrorIn006,
  rotateContrastCupIn006,
  stepSpatialStageIn007,
  toggleBlackLidIn007,
  useKeyOnCellarDoorIn007,
} from './morningsPortal1';
import {
  advanceBoundaryCausalityStageIn012,
  advancePortal1LateMorning,
  computeCordGeometry015,
  cutCordWithCleanKnifeIn015,
  evaluateAnimalPresence011,
  evaluateCellarObjectReveal016,
  getKnifeBladeContactPoint015,
  isKnifeOnCordZone015,
  lightLanternIn016,
  moveCupFreelyAfterCutIn015,
  moveCupToSaltBoundaryIn012,
  moveLanternBeamIn016,
  placeCleanClothIn011,
  placeWaterBowlIn011,
  SALT_BOUNDARY_X_012,
  setCellarDescentViewIn016,
  SHELF_ITEM_POSITIONS_016,
  stepBackAndGiveSpaceIn011,
  testCupCordTensionIn015,
  toggleDoorPerspectiveIn011,
} from './morningsPortal1Late';
import { PORTAL1_CUPS, isCupGestureSatisfiedByWorld } from './portal1';
import { resolveProgressiveHintForWorld } from './progressiveHints';
import {
  computeCup004StageSeparationRatio,
  evaluateCup004Correspondence,
  getNextUnobservedCupAngleDelta006,
  isCup006FullInspectionReady,
  resolveContrastCupPerspective006,
  resolveMirrorPerspective006,
  resolveNonOverlappingCupPosition004,
} from './progressiveHintsHelpers';
import { evaluateTableSimulation } from './simulation';
import { createInitialWorldState } from './storage';

test('§1 Narrative Authority: PORTAL1_CUPS aligns 003, 004, 005, 006 with implemented encounters', () => {
  const c003 = PORTAL1_CUPS.find((c) => c.id === '003');
  const c004 = PORTAL1_CUPS.find((c) => c.id === '004');
  const c005 = PORTAL1_CUPS.find((c) => c.id === '005');
  const c006 = PORTAL1_CUPS.find((c) => c.id === '006');
  assert.ok(c003 && c004 && c005 && c006);

  assert.equal(c003.perspective, 'mesa');
  assert.match(c003.situation + ' ' + c003.transformation, /lousa|rolha|Medo|giz/i);
  assert.match(c004.situation + ' ' + c004.transformation, /gato|segunda xícara|reflexo/i);
  assert.match(c005.situation + ' ' + c005.transformation, /mancha|açucareiro|lousa|Sim/i);
  assert.match(c006.situation + ' ' + c006.transformation, /vitrola|porcelana|espelho|mandíbula/i);

  let w003 = enterEpisode(createInitialWorldState(), '003');
  const snap = evaluateTableSimulation(w003.tableObjects, 0);
  assert.equal(isCupGestureSatisfiedByWorld('003', w003, snap), false);
  w003 = { ...w003, encounter003: { ...w003.encounter003, medoSpokenByProtagonist: true } };
  assert.equal(isCupGestureSatisfiedByWorld('003', w003, snap), true);
});

test('§3 Cup 002 Optical Puzzle: common shadow tracks spoon & cloth while anomalous reflection emerges progressively', () => {
  let w = enterEpisode(createInitialWorldState(), '002');
  const before = evaluateLightReflectionStudy002(w);
  assert.equal(before.comparisonPhase, 'before');
  assert.ok(before.anomalousElementClarity < 0.25);

  // Rotating spoon modifies common shadow angle/length without revealing anomalous smile prematurely
  const rotRes = rotateSpoonIn002(w, 65);
  w = rotRes.world;
  const rotated = evaluateLightReflectionStudy002(w);
  assert.notEqual(rotated.commonShadowAngleDeg, before.commonShadowAngleDeg);
  assert.equal(w.encounter002.observedOpticalPhases?.includes('before'), true);

  // Partial & full filtering progressively clarify anomalous fixed smile and soften common shadow
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;
  const partial = setClothCoverageIn002(w, 0.55);
  const midStudy = evaluateLightReflectionStudy002(partial.world);
  const full = setClothCoverageIn002(partial.world, 1.0, { allowStepAdvance: true });
  const fullStudy = evaluateLightReflectionStudy002(full.world);

  assert.equal(midStudy.comparisonPhase, 'during');
  assert.ok(fullStudy.anomalousElementClarity > midStudy.anomalousElementClarity);
  assert.ok(fullStudy.commonShadowBlurPx > before.commonShadowBlurPx);
  assert.equal(full.world.encounter002.observedOpticalPhases?.includes('during'), true);

  // Removing cloth after filtering records 'after' comparison phase while preserving cloth return
  const removed = setClothCoverageIn002(full.world, 0);
  assert.equal(removed.world.encounter002.observedOpticalPhases?.includes('after'), true);
  assert.equal(removed.world.encounter002.hadFilteredLamp, true);
});

test('§4 Cup 003 Three-Element Investigation: chalkboard, jar, and cup observed independently with visual consequences', () => {
  let w = enterEpisode(createInitialWorldState(), '003');
  const initVisual = evaluateThreeElementState003(w);
  assert.equal(initVisual.corkState, 'sealed');
  assert.equal(initVisual.coldMistIntensity, 0);

  // Observe chalkboard independently
  const obsBoard = observeElementIn003(w, 'chalkboard');
  assert.equal(obsBoard.changed, true);
  assert.equal(obsBoard.world.encounter003.boardObservedIndependently, true);
  w = obsBoard.world;

  // Advance to written -> erase all 6 words -> erased chalkboard, then open dark jar
  w = advanceEncounter003(w, 'notar_quadro_003').world;
  for (let i = 0; i < 6; i++) {
    w = advanceEncounter003(w, 'apagar_quadro_003').world;
  }
  const erasedVisual = evaluateThreeElementState003(w);
  assert.ok(erasedVisual.chalkDustOpacity > 0.5);

  // Advance to jars beat and pull cork -> cold mist rises & Medo chalk recomposes
  w = advanceEncounter003(w, 'olhar_lousa_limpa_003').world;
  w = advanceEncounter003(w, 'perguntar_humano_003').world;
  w = pullCorkIn003(w, { allowStepAdvance: true }).world;
  const openedVisual = evaluateThreeElementState003(w);
  assert.equal(openedVisual.corkState, 'removed');
  assert.ok(openedVisual.coldMistIntensity > 0.5);
  assert.ok(openedVisual.medoChalkIntensity > 0.5);

  // Empty cup resistance crackles dry without creating a liquid drop
  w = {
    ...w,
    tableObjects: { ...w.tableObjects, xicara: { ...w.tableObjects.xicara, fill: 0 } },
  };
  w = advanceEncounter003(w, 'resistir_nome_003').world;
  const emptyCrackVisual = evaluateThreeElementState003(w);
  assert.equal(emptyCrackVisual.cupCrackState, 'dry_crackled_empty');
  assert.equal(w.encounter003.cupLeaking, false);

  const obsCup = touchCrackIn003(w);
  assert.equal(obsCup.changed, true);
  assert.equal(obsCup.world.encounter003.crackTouched, true);
});

test('§5 Cup 004 Two-Cup Investigation: non-overlap enforced & familiar trace never anticipated during disdain/envy', () => {
  let w = enterEpisode(createInitialWorldState(), '004');
  w = advancePortal1Morning(w, '004', 'notar_duas_xicaras_004').world;
  // Phase 1 (desprezo): bringing cups close must NOT overlap and must NOT reveal familiar trace
  w = inspectSecondCupIn004(w).world;
  assert.equal(w.encounter004.reflectionPhase, 1);

  const attemptOverlap = moveSecondCupIn004(w, w.tableObjects.xicara.x + 10, w.tableObjects.xicara.y);
  const pos = attemptOverlap.world.encounter004.secondCupPos!;
  const sep = Math.hypot(pos.x - w.tableObjects.xicara.x, pos.y - w.tableObjects.xicara.y);
  assert.ok(
    sep >= CUP004_MIN_SEPARATION_DIST - 1,
    `expected separation >= ${CUP004_MIN_SEPARATION_DIST}, got ${sep}`
  );

  const corrPhase1 = evaluateCup004Correspondence(attemptOverlap.world);
  assert.equal(corrPhase1.canRevealFamiliarTrace, false);
  assert.equal(corrPhase1.correspondenceStrength, 0);
  assert.equal(attemptOverlap.world.encounter004.cupsCompared, false);

  // Advance through literary beats (desprezo -> inveja -> traço), then bring cups side-by-side
  w = { ...attemptOverlap.world, encounter004: { ...attemptOverlap.world.encounter004, stepId: 'm004_reflexo_desprezo' } };
  w = inspectSecondCupIn004(w).world; // phase 2
  assert.equal(w.encounter004.reflectionPhase, 2);
  w = { ...w, encounter004: { ...w.encounter004, stepId: 'm004_reflexo_inveja' } };
  w = inspectSecondCupIn004(w).world; // phase 3
  assert.equal(w.encounter004.reflectionPhase, 3);

  const aligned = moveSecondCupIn004(w, w.tableObjects.xicara.x + 95, w.tableObjects.xicara.y);
  const corrPhase3 = evaluateCup004Correspondence(aligned.world);
  assert.equal(corrPhase3.canRevealFamiliarTrace, true);
  assert.ok(corrPhase3.correspondenceStrength > 0.8);
  assert.equal(aligned.world.encounter004.cupsCompared, true);
});

test('§6 Cup 006 Complementary Perspectives: small arbitrary nudge does not complete inspection; exterior/interior & jaw do', () => {
  let w = enterEpisode(createInitialWorldState(), '006');
  w = advancePortal1Morning(w, '006', 'observar_porcelana_006').world;

  // Tiny arbitrary rotation (10°) stays exterior_white -> MUST NOT falsely mark cupInspected
  w = rotateContrastCupIn006(w, 10).world;
  assert.equal(resolveContrastCupPerspective006(w.encounter006.cupAngle), 'exterior_white');
  assert.equal(w.encounter006.cupInspected, false);

  // Rotating into interior_dark reveals complementary interior perspective
  w = rotateContrastCupIn006(w, 160).world;
  assert.equal(resolveContrastCupPerspective006(w.encounter006.cupAngle), 'interior_dark');
  assert.equal(w.encounter006.cupInspected, true);

  // Mirror tiny nudge stays serene_forehead -> MUST NOT falsely mark mirrorInspected
  w = orientMirrorIn006(w, 10).world;
  assert.equal(
    resolveMirrorPerspective006(w.encounter006.mirrorAngle, w.encounter006.mirrorExpression),
    'serene_forehead'
  );
  assert.equal(w.encounter006.mirrorInspected, false);

  // Orienting mirror into candid jaw angle exposes tense_jaw and completes inspection
  w = orientMirrorIn006(w, 85).world;
  assert.equal(
    resolveMirrorPerspective006(w.encounter006.mirrorAngle, w.encounter006.mirrorExpression),
    'tense_jaw'
  );
  assert.equal(w.encounter006.mirrorInspected, true);
  assert.equal(isCup006FullInspectionReady(w.encounter006).allComplementarySurfacesSeen, true);
});

test('§7 Cup 007 Spatial Cellar Puzzle: lid removal leans steam toward door, table observation works, latch resists without opening', () => {
  let w = enterEpisode(createInitialWorldState(), '007');
  assert.equal(evaluateCup007SpatialState(w).steamLeanStrength, 0);

  w = toggleBlackLidIn007(w).world;
  const afterLid = evaluateCup007SpatialState(w);
  assert.ok(afterLid.steamLeanStrength > 0.4);
  assert.equal(afterLid.canObserveDoorFromTable, true);

  const obsDoor = observeCellarDoorFromTableIn007(w);
  assert.equal(obsDoor.changed, true);
  assert.equal(obsDoor.world.encounter007.doorRecognized, true);

  // Present key, walk table -> hall_mid -> cellar_threshold, test latch (never opens/descends on 007)
  w = advancePortal1Morning(obsDoor.world, '007', 'receber_chave_007').world;
  w = stepSpatialStageIn007(w, 'hall_mid').world;
  assert.equal(w.encounter007.spatialStage, 'hall_mid');
  w = stepSpatialStageIn007(w, 'cellar_threshold').world;
  assert.equal(w.encounter007.spatialStage, 'cellar_threshold');

  const latch = useKeyOnCellarDoorIn007(w);
  assert.equal(latch.changed, true);
  assert.equal(evaluateCup007SpatialState(latch.world).latchContactState, 'resisted_without_opening');
  // Retreat back to table remains available
  const retreated = stepSpatialStageIn007(latch.world, 'table');
  assert.equal(retreated.world.encounter007.spatialStage, 'table');
});

test('§8 Cup 011 Presence & Approach: proximity directly governs 5 organic animal states', () => {
  let w = enterEpisode(createInitialWorldState(), '011');
  assert.equal(evaluateAnimalPresence011(w).stage, 'observing');

  // Place bowl & cloth near doorway -> animal perceives water
  w = advancePortal1LateMorning(w, '011', 'c011_olhar_tigela').world;
  w = placeWaterBowlIn011(w, { x: 66, y: 78 }).world;
  w = placeCleanClothIn011(w, { x: 54, y: 80 }).world;
  assert.equal(evaluateAnimalPresence011(w).stage, 'perceiving_water');

  // Advancing too close triggers defensive retreat
  w = advancePortal1LateMorning(w, '011', 'c011_ir_espaco').world;
  w = advancePortal1LateMorning(w, '011', 'c011_aproximar_brusco').world;
  assert.equal(evaluateAnimalPresence011(w).stage, 'defensive_retreat');

  // Stepping back gives space -> animal approaches to drink
  w = stepBackAndGiveSpaceIn011(w).world;
  assert.equal(evaluateAnimalPresence011(w).stage, 'approaching');
});

test('§9 Cup 012 Boundary Causality: staged progression (resistance -> oscillation -> stabilized) without repetition', () => {
  let w = enterEpisode(createInitialWorldState(), '012');
  w = advancePortal1LateMorning(w, '012', 'observar_sal_012').world;
  w = advancePortal1LateMorning(w, '012', 'ver_risco_sal_012').world;

  // Stage 1: cup hits resistance at salt line (candle & voice not yet stabilized)
  const s1 = moveCupToSaltBoundaryIn012(w, SALT_BOUNDARY_X_012, { staged: true });
  assert.equal(s1.changed, true);
  assert.equal(s1.world.encounter012.boundaryStage, 'resistance');
  assert.equal(s1.world.encounter012.flameStabilized, false);

  // Stage 2: coffee oscillates
  const s2 = advanceBoundaryCausalityStageIn012(s1.world);
  assert.equal(s2.changed, true);
  assert.equal(s2.world.encounter012.boundaryStage, 'oscillation');
  assert.equal(s2.world.encounter012.flameStabilized, false);

  // Stage 3: candle steadies & voice calms
  const s3 = advanceBoundaryCausalityStageIn012(s2.world);
  assert.equal(s3.changed, true);
  assert.equal(s3.world.encounter012.boundaryStage, 'stabilized');
  assert.equal(s3.world.encounter012.flameStabilized, true);
  assert.equal(s3.world.encounter012.cupStoppedAtBoundary, true);

  // Idempotent: no needless repetition once stabilized
  const s4 = advanceBoundaryCausalityStageIn012(s3.world);
  assert.equal(s4.changed, false);
});

test('§10 Cup 015 Resistance vs Passage: sub-limit moves conserve position, cord straightens with extension, post-cut passes limit', () => {
  let w = enterEpisode(createInitialWorldState(), '015');
  const startGeo = computeCordGeometry015(w.encounter015);
  const startSag = startGeo.controlPoint.y - startGeo.midpoint.y;

  // Small sub-limit pull conserves position (changed: true) without hitting taut ceiling
  const smallPull = testCupCordTensionIn015(w, { x: 42, y: 60 });
  assert.equal(smallPull.changed, true);
  assert.equal(smallPull.world.encounter015.cupX, 42);

  // Full pull stretches cord taut (less catenary sag than slack start)
  const fullPull = testCupCordTensionIn015(smallPull.world, { x: 14, y: 74 });
  const tautGeo = computeCordGeometry015(fullPull.world.encounter015);
  const tautSag = tautGeo.controlPoint.y - tautGeo.midpoint.y;
  assert.ok(tautGeo.extensionRatio > startGeo.extensionRatio);
  assert.ok(tautSag < startSag);

  // Cut cord & repeat previously blocked displacement freely
  const cut = cutCordWithCleanKnifeIn015(fullPull.world, 'player', undefined, { accessibleShortcut: true });
  assert.equal(cut.world.encounter015.cordCut, true);
  const freeMove = moveCupFreelyAfterCutIn015(cut.world, { x: 16, y: 72 });
  assert.equal(freeMove.changed, true);
  assert.equal(freeMove.world.encounter015.cupMovedFreelyAfterCut, true);
});

test('§11 Cup 016 Reuse Optical Knowledge: lantern proximity smoothly clarifies familiar Portal I shelf objects', () => {
  let w = enterEpisode(createInitialWorldState(), '016');
  w = lightLanternIn016(w).world;
  w = setCellarDescentViewIn016(w, 'door_threshold').world;
  w = moveLanternBeamIn016(w, 62, 63).world;
  w = setCellarDescentViewIn016(w, 'cellar_steps').world;

  // Far from frasco_medo -> dim silhouette
  const farW = moveLanternBeamIn016(w, 24, 72).world;
  const farReveal = evaluateCellarObjectReveal016(farW.encounter016, 'frasco_medo');
  // Near frasco_medo -> clear recognition
  const pos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  const nearW = moveLanternBeamIn016(farW, pos.x, pos.y).world;
  const nearReveal = evaluateCellarObjectReveal016(nearW.encounter016, 'frasco_medo');

  assert.ok(nearReveal.revealClarity > farReveal.revealClarity + 0.5);
  assert.equal(nearReveal.inBeamRange, true);
});

test('§12 & §15 Cup 017 Anti-Puzzle & Progressive Hints: 3-level hints work on puzzles and strictly disable on 017, silence & lingering', () => {
  // Cup 017 NEVER offers a hint (anti-puzzle has no right solution)
  const w017 = enterEpisode(createInitialWorldState(), '017');
  assert.equal(resolveProgressiveHintForWorld(w017), null);

  // Cup 002 offers 3-level hint while investigating, and hides it when dwelling in silence
  const w002 = advanceEncounter002(enterEpisode(createInitialWorldState(), '002'), 'olhar_mesa_002').world;
  const h002 = resolveProgressiveHintForWorld(w002);
  assert.ok(h002 !== null);
  assert.equal(h002.level1Target, 'spoon_and_cloth_002');
  assert.ok(h002.level2Cue.length > 0);
  assert.equal(h002.level3ActionId, 'assist_002_rotate_spoon');

  const w002Silence = { ...w002, encounter002: { ...w002.encounter002, isDwellingInSilence: true } };
  assert.equal(resolveProgressiveHintForWorld(w002Silence), null);

  // Ruptura I relational mirror flow works via ruptura1_approach -> ruptura1_confirm_manifest and provides opt-in hint
  let wR1 = createInitialWorldState();
  wR1 = {
    ...wR1,
    dramaturgia: {
      ...wR1.dramaturgia,
      completedEpisodes: [
        '001', '002', '003', '004', '005', '006', '007', '008',
        '009', '010', '011', '012', '013', '014', '015', '016', '017',
      ],
    },
  };
  assert.equal(canEnterRuptura1Chamber(wR1), true);
  wR1 = enterEpisode(wR1, 'ruptura_1');
  const hR1Covered = resolveProgressiveHintForWorld(wR1);
  assert.equal(hR1Covered?.level1Target, 'mirror_cloth_r1');

  wR1 = applyEpisodeAction(wR1, 'ruptura_1', 'ruptura1_uncover');
  const hR1Uncovered = resolveProgressiveHintForWorld(wR1);
  assert.equal(hR1Uncovered?.level1Target, 'mirror_glass_r1');

  wR1 = applyEpisodeAction(wR1, 'ruptura_1', 'ruptura1_approach', 'frasco_medo');
  assert.equal(wR1.dramaturgia.ruptura1Stage, 'object_approached');
  wR1 = applyEpisodeAction(wR1, 'ruptura_1', 'ruptura1_confirm_manifest');
  assert.equal(wR1.dramaturgia.ruptura1Stage, 'manifested');
  assert.equal(wR1.dramaturgia.ruptura1ChosenObject, 'frasco_medo');
  // Once manifested, hint disappears
  assert.equal(resolveProgressiveHintForWorld(wR1), null);
});

test('Refinement 1: Cup 002 shadow offsets track spoon rotation & anomalousElementClarity scales with filtering', () => {
  let w = enterEpisode(createInitialWorldState(), '002');
  const s0 = evaluateLightReflectionStudy002(w);
  assert.equal(typeof s0.commonShadowOffsetX, 'number');
  assert.equal(typeof s0.commonShadowOffsetY, 'number');

  w = rotateSpoonIn002(w, 90).world;
  const sRot = evaluateLightReflectionStudy002(w);
  assert.ok(
    sRot.commonShadowOffsetX !== s0.commonShadowOffsetX ||
      sRot.commonShadowOffsetY !== s0.commonShadowOffsetY,
    'common spoon shadow vector should shift with spoon angle'
  );

  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;
  const c25 = evaluateLightReflectionStudy002(setClothCoverageIn002(w, 0.25).world).anomalousElementClarity;
  const c65 = evaluateLightReflectionStudy002(setClothCoverageIn002(w, 0.65).world).anomalousElementClarity;
  const c100 = evaluateLightReflectionStudy002(setClothCoverageIn002(w, 1.0).world).anomalousElementClarity;
  assert.ok(c65 > c25 && c100 > c65, 'anomalous clarity should rise smoothly with cloth filtering');
});

test('Refinement 3: Cup 004 bilateral saucer separation, edge safety & live correspondence decoupled from memory', () => {
  let w = enterEpisode(createInitialWorldState(), '004');
  w = advancePortal1Morning(w, '004', 'notar_duas_xicaras_004').world;
  w = inspectSecondCupIn004(w).world;
  w = { ...w, encounter004: { ...w.encounter004, stepId: 'm004_reflexo_desprezo' } };
  w = inspectSecondCupIn004(w).world;
  w = { ...w, encounter004: { ...w.encounter004, stepId: 'm004_reflexo_inveja' } };
  w = inspectSecondCupIn004(w).world; // Phase 3

  // Moving player cup directly onto second cup MUST maintain stage-space saucer separation
  const sec = w.encounter004.secondCupPos ?? { x: 645, y: 455 };
  const pushedPlayer = moveTabletopCupFreely(w, sec.x, sec.y).world;
  const ratioAfterPlayerMove = computeCup004StageSeparationRatio(
    pushedPlayer.tableObjects.xicara,
    pushedPlayer.encounter004.secondCupPos ?? { x: 645, y: 455 }
  );
  assert.ok(ratioAfterPlayerMove >= 0.99, `player cup overlapped second cup: ratio=${ratioAfterPlayerMove}`);

  // Near far table border, separation must NOT collapse under table clamp
  const cornerResolved = resolveNonOverlappingCupPosition004(
    { x: 930, y: 195 },
    { x: 930, y: 195 },
    { xMin: 240, xMax: 940, yMin: 190, yMax: 610 }
  );
  const cornerRatio = computeCup004StageSeparationRatio(cornerResolved, { x: 930, y: 195 });
  assert.ok(cornerRatio >= 0.99, `corner clamp collapsed separation: ratio=${cornerRatio}`);

  // Bringing cups close establishes live correspondence AND registers memory
  const close = moveSecondCupIn004(pushedPlayer, pushedPlayer.tableObjects.xicara.x + 210, pushedPlayer.tableObjects.xicara.y).world;
  const closeCorr = evaluateCup004Correspondence(close);
  assert.equal(close.encounter004.cupsCompared, true);
  assert.ok(closeCorr.correspondenceStrength > 0.7);

  // Moving cups far apart reduces live correspondence while preserving discovery memory
  const far = moveSecondCupIn004(close, 920, 420).world;
  const farCorr = evaluateCup004Correspondence(far);
  assert.equal(far.encounter004.cupsCompared, true, 'narrative discovery memory must remain preserved');
  assert.ok(
    farCorr.correspondenceStrength < closeCorr.correspondenceStrength,
    'live reflection correspondence should diminish when cups are separated'
  );
});

test('Refinement 4: Cup 006 requires observing rim_contrast and interior_dark distinctly while preserving legacy saves', () => {
  let w = enterEpisode(createInitialWorldState(), '006');
  w = advancePortal1Morning(w, '006', 'observar_porcelana_006').world;

  // Observing rim_contrast only MUST NOT auto-mark interiorSeen on a fresh game
  w = rotateContrastCupIn006(w, 36).world; // 20 -> 56 (rim_contrast)
  assert.equal(resolveContrastCupPerspective006(w.encounter006.cupAngle), 'rim_contrast');
  const afterRim = isCup006FullInspectionReady(w.encounter006);
  assert.equal(afterRim.rimSeen, true);
  assert.equal(afterRim.interiorSeen, false);

  // Assisted angle delta helper guides cleanly to the remaining unobserved perspective (interior_dark)
  const nextDelta = getNextUnobservedCupAngleDelta006(w.encounter006);
  w = rotateContrastCupIn006(w, nextDelta).world;
  assert.equal(resolveContrastCupPerspective006(w.encounter006.cupAngle), 'interior_dark');
  assert.equal(isCup006FullInspectionReady(w.encounter006).interiorSeen, true);

  // Legacy compatibility: old saves with observedCupPerspectives === undefined and cupInspected === true remain complete
  const legacyReady = isCup006FullInspectionReady({
    ...w.encounter006,
    observedCupPerspectives: undefined,
    mirrorJawObserved: undefined,
    cupInspected: true,
    mirrorInspected: true,
  });
  assert.equal(legacyReady.allComplementarySurfacesSeen, true);
});

test('Refinement 6: Cup 011 toggleDoorPerspectiveIn011 ties proximity to retreat/approach while preserving placements', () => {
  let w = enterEpisode(createInitialWorldState(), '011');
  w = advancePortal1LateMorning(w, '011', 'c011_olhar_tigela').world;
  w = placeWaterBowlIn011(w, { x: 66, y: 78 }).world;
  w = placeCleanClothIn011(w, { x: 54, y: 80 }).world;

  // Switching to door space with valid bowl & cloth moves closer; returning to table gives space & invites approach
  w = toggleDoorPerspectiveIn011(w, true).world;
  assert.equal(w.encounter011.doorPerspectiveActive, true);
  w = toggleDoorPerspectiveIn011(w, false).world;
  assert.equal(w.encounter011.doorPerspectiveActive, false);
  assert.equal(w.encounter011.animalState, 'sniffing');
  assert.equal(evaluateAnimalPresence011(w).stage, 'approaching');
  assert.equal(w.encounter011.bowlPlacedNearDoor, true);
  assert.equal(w.encounter011.clothPlacedBesideBowl, true);

  // Abruptly re-approaching door while animal is approaching triggers defensive_retreat without undoing bowl/cloth
  w = toggleDoorPerspectiveIn011(w, true).world;
  assert.equal(w.encounter011.animalState, 'retreated');
  assert.equal(evaluateAnimalPresence011(w).stage, 'defensive_retreat');
  assert.equal(w.encounter011.bowlPlacedNearDoor, true);
  assert.equal(w.encounter011.clothPlacedBesideBowl, true);
});

test('Refinement 8: Cup 015 curved cord geometry exposes true curveMidpoint and blade-edge hit testing', () => {
  const w = enterEpisode(createInitialWorldState(), '015');
  const geo = computeCordGeometry015(w.encounter015);
  const cupPos = { x: w.encounter015.cupX ?? 50, y: w.encounter015.cupY ?? 58 };
  assert.ok(
    geo.curveMidpoint.y > geo.midpoint.y,
    'slack cord curveMidpoint should sit below the straight chord midpoint'
  );
  // Knife whose blade contact sits on the curved midpoint hits the cord
  const bladeAtMid = {
    x: geo.curveMidpoint.x + 3.4,
    y: geo.curveMidpoint.y - 1.2,
  };
  const contact = getKnifeBladeContactPoint015(bladeAtMid);
  assert.ok(Math.hypot(contact.x - geo.curveMidpoint.x, contact.y - geo.curveMidpoint.y) < 1);
  assert.equal(isKnifeOnCordZone015(bladeAtMid, cupPos), true);
  // Knife far away from curve does NOT hit the cord
  assert.equal(isKnifeOnCordZone015({ x: 15, y: 20 }, cupPos), false);
});

test('Refinement 12: Ruptura I assisted hint preserves player vestige choice without pre-selecting a specific object', () => {
  let wR1 = createInitialWorldState();
  wR1 = {
    ...wR1,
    dramaturgia: {
      ...wR1.dramaturgia,
      completedEpisodes: [
        '001', '002', '003', '004', '005', '006', '007', '008',
        '009', '010', '011', '012', '013', '014', '015', '016', '017',
      ],
    },
  };
  wR1 = enterEpisode(wR1, 'ruptura_1');
  wR1 = applyEpisodeAction(wR1, 'ruptura_1', 'ruptura1_uncover');
  const hint = resolveProgressiveHintForWorld(wR1);
  assert.ok(hint !== null);
  assert.equal(hint.level3ActionId, 'assist_r1_approach_vestige');
  assert.doesNotMatch(hint.level3Label, /xícara|rachada/i);
});
