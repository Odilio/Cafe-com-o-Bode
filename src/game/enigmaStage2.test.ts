import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyEpisodeAction,
  canEnterRuptura1Chamber,
  enterEpisode,
  getEpisodeImplementationStatus,
  isEpisodeLegitimatelyConcludable,
  isPortal1Complete,
} from './dramaturgia';
import {
  evaluateLightReflectionStudy002,
  isBodeCupLifted,
  moveTabletopCupFreely,
  resolveBodeBehavioralRegime,
} from './livingWorld';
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
  getObservantChoiceForPortal1Morning,
  inspectSecondCupIn004,
  moveSecondCupIn004,
  observeCellarDoorFromTableIn007,
  orientMirrorIn006,
  rotateContrastCupIn006,
  stepSpatialStageIn007,
  toggleBlackLidIn007,
  useKeyOnCellarDoorIn007,
  wipeChalkRegionIn005,
} from './morningsPortal1';
import {
  advanceBoundaryCausalityStageIn012,
  advancePortal1LateMorning,
  computeCordGeometry015,
  cutCordWithCleanKnifeIn015,
  evaluateAnimalPresence011,
  evaluateCellarObjectReveal016,
  finishBodeKnifeCleanupIn015,
  getKnifeBladeContactPoint015,
  getKnifeCenterForBladePoint015,
  isKnifeOnCordZone015,
  KNIFE_SPRITE_GEOMETRY_015,
  lightLanternIn016,
  moveCupFreelyAfterCutIn015,
  moveCupToSaltBoundaryIn012,
  moveLanternBeamIn016,
  placeCleanClothIn011,
  placeWaterBowlIn011,
  SALT_BOUNDARY_X_012,
  SALT_CONTACT_THRESHOLD_012,
  setCellarDescentViewIn016,
  SHELF_ITEM_POSITIONS_016,
  stepBackAndGiveSpaceIn011,
  testCupCordTensionIn015,
  toggleDoorPerspectiveIn011,
  advanceAnimalDrinkingIn011,
} from './morningsPortal1Late';
import { resolveSpatialDoorAcoustics } from './audio';
import {
  DESVELAMENTO_I_EXILIO_BLOCKS,
  saveAnatomiaReadingProgress,
  updateAnatomiaReaderPrefs,
} from './anatomiaInvisivel';
import { PORTAL1_CUPS, isCupGestureSatisfiedByWorld } from './portal1';
import { resolveProgressiveHintForWorld } from './progressiveHints';
import {
  applyGrabOffset,
  computeCup004StageSeparationRatio,
  computeGrabOffset,
  describeCup010SoundEvent,
  evaluateCup004Correspondence,
  getNextUnobservedCupAngleDelta006,
  isCup006FullInspectionReady,
  resolveContrastCupPerspective006,
  resolveCup005NapkinWearStage,
  resolveMarkedCupPerspective014,
  resolveMirrorPerspective006,
  resolveNonOverlappingCupPosition004,
  resolvePersistentCafePOIs,
  resolvePerspectiveTransition,
  shouldApplyAssistedStep,
} from './progressiveHintsHelpers';
import {
  resolveRuptura1ClothState,
  resolveRuptura1ManifestRhythm,
  resolveRuptura1MirrorMemorySpec,
  resolveSilenceMirrorSequence,
  RUPTURA1_STONE_GROUNDING,
} from './ruptura1Helpers';
import {
  getContextualDetailOptionsForEpisode,
  resolveContextualDetailCamera,
} from '../components/encounter/encounterStageAssets';
import { evaluateTableSimulation } from './simulation';
import { createInitialWorldState, hydrateWorldState } from './storage';
import { navigateToPerspective } from './scenes';
import {
  beginRuptura1TraversalFrom017,
  briefPassageToNextMorning,
  completeFarewellToInterval,
  departCurrentVisit,
} from './visitLifecycle';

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

  // Intermediate balanced filtering clarifies anomalous fixed smile; smothering at 1.0 darkens it again
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;
  const slight = setClothCoverageIn002(w, 0.25);
  const slightStudy = evaluateLightReflectionStudy002(slight.world);
  const balanced = setClothCoverageIn002(slight.world, 0.65, { allowStepAdvance: true });
  const balancedStudy = evaluateLightReflectionStudy002(balanced.world);
  const smothered = setClothCoverageIn002(balanced.world, 1.0);
  const smotheredStudy = evaluateLightReflectionStudy002(smothered.world);

  assert.equal(balancedStudy.comparisonPhase, 'during');
  assert.ok(balancedStudy.anomalousElementClarity > slightStudy.anomalousElementClarity);
  assert.ok(balancedStudy.anomalousElementClarity > smotheredStudy.anomalousElementClarity);
  assert.ok(balancedStudy.commonShadowBlurPx > before.commonShadowBlurPx);
  assert.equal(balanced.world.encounter002.observedOpticalPhases?.includes('during'), true);

  // Removing cloth after filtering records 'after' comparison phase while preserving cloth return
  const removed = setClothCoverageIn002(balanced.world, 0);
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
  assert.ok(
    c65 > c25 && c65 > c100,
    'anomalous clarity should peak at balanced intermediate cloth filtering and drop under glare or smothered darkness'
  );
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
  // Knife whose blade contact sits on the curved midpoint hits the cord (derived from unified 1600x900 sprite geometry)
  const bladeAtMid = getKnifeCenterForBladePoint015(geo.curveMidpoint, {
    angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
    scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
  });
  const contact = getKnifeBladeContactPoint015(bladeAtMid, {
    angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
    scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
  });
  assert.ok(Math.hypot(contact.x - geo.curveMidpoint.x, contact.y - geo.curveMidpoint.y) < 0.25);
  assert.equal(
    isKnifeOnCordZone015(bladeAtMid, cupPos, {
      angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
      scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
    }),
    true
  );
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

test('Gameplay Spec §6: Cup 006 observation never fabricates inspection flags and closures enforce real events', () => {
  let w = enterEpisode(createInitialWorldState(), '006');
  const obs = advancePortal1Morning(w, '006', 'observar_xicara_espelho_006');
  w = obs.world;

  // Observing from arrival MUST NOT fabricate cupInspected, mirrorInspected, or runtime flags
  assert.equal(w.encounter006.cupInspected, false);
  assert.equal(w.encounter006.mirrorInspected, false);
  assert.equal(w.dramaturgia.sceneRuntime.scene006ContrastCupRotated, false);
  assert.equal(w.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned, false);

  // Without observing both exterior/interior and mirror jaw, premature choices must not bypass inspection
  const prematureHands = advancePortal1Morning(w, '006', 'aproximar_maos_006');
  assert.equal(prematureHands.changed, false);
  assert.equal(prematureHands.world.encounter006.stepId, 'm006_porcelana_espelho');

  // Even if manually forced to m006_calor_lareira without inspection, closure MUST be rejected atomically
  // without stranding the player in m006_silencio_livre or visit.phase = 'lingering'
  const forcedUninspected = {
    ...w,
    encounter006: { ...w.encounter006, stepId: 'm006_calor_lareira' as const },
  };
  assert.equal(isEpisodeLegitimatelyConcludable(forcedUninspected, '006'), false);

  const rejectedClose = advancePortal1Morning(forcedUninspected, '006', 'encerrar_conversa_006');
  assert.equal(rejectedClose.rejected, true);
  assert.equal(rejectedClose.reason, 'missing_006_material_events');
  assert.equal(rejectedClose.world.encounter006.stepId, 'm006_calor_lareira');
  assert.notEqual(rejectedClose.world.visit.phase, 'lingering');
  assert.equal(rejectedClose.world.dramaturgia.completedEpisodes.includes('006'), false);
  assert.equal(rejectedClose.world.dramaturgia.sceneRuntime.scene006ContrastCupRotated, false);
  assert.equal(rejectedClose.world.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned, false);

  // Performing real rotation (exterior + interior) & mirror jaw orientation + warm hold genuinely enables legitimate closure
  w = rotateContrastCupIn006(w, 160).world;
  w = orientMirrorIn006(w, 85).world;
  assert.equal(w.dramaturgia.sceneRuntime.scene006ContrastCupRotated, true);
  assert.equal(w.dramaturgia.sceneRuntime.scene006MirrorSmudgeAligned, true);
  w = advancePortal1Morning(w, '006', 'aproximar_maos_006').world;
  w = advancePortal1Morning(w, '006', 'segurar_duas_maos_006').world;
  w = advancePortal1Morning(w, '006', 'falar_silencio_006').world;
  const honestClose = advancePortal1Morning(w, '006', 'falar_fecho_006');
  assert.equal(honestClose.rejected, undefined);
  assert.equal(isEpisodeLegitimatelyConcludable(honestClose.world, '006'), true);
  assert.equal(honestClose.world.dramaturgia.completedEpisodes.includes('006'), true);

  // Contemplative observant path also completes 006 honestly via explicit real-execution choices
  let wObs = enterEpisode(createInitialWorldState(), '006');
  for (let i = 0; i < 12 && !wObs.dramaturgia.completedEpisodes.includes('006'); i++) {
    const nextChoice = getObservantChoiceForPortal1Morning(wObs, '006');
    assert.ok(nextChoice, `expected observant choice at step ${wObs.encounter006.stepId}`);
    wObs = advancePortal1Morning(wObs, '006', nextChoice).world;
  }
  assert.equal(wObs.dramaturgia.completedEpisodes.includes('006'), true);
  assert.equal(wObs.encounter006.cupInspected, true);
  assert.equal(wObs.encounter006.mirrorInspected, true);
});

test('Gameplay Spec §6: Portal I closures (004, 005, 007, 009) never fabricate missing runtime prerequisites', () => {
  // Cup 004 closure without cup reflection comparison stays incomplete
  let w004 = enterEpisode(createInitialWorldState(), '004');
  w004 = { ...w004, encounter004: { ...w004.encounter004, stepId: 'm004_comparacao' } };
  const close004 = advancePortal1Morning(w004, '004', 'falar_fecho_004');
  assert.equal(close004.world.dramaturgia.sceneRuntime.scene004CupsCompared, false);
  assert.equal(close004.world.dramaturgia.completedEpisodes.includes('004'), false);

  // Cup 005 closure without table spill / sugar bowl / chalk prerequisites stays incomplete
  let w005 = enterEpisode(createInitialWorldState(), '005');
  w005 = { ...w005, encounter005: { ...w005.encounter005, stepId: 'm005_acucareiro_volta' } };
  const close005 = advancePortal1Morning(w005, '005', 'escolher_puro_005');
  assert.equal(close005.world.dramaturgia.sceneRuntime.scene005ChalkSimsErased, false);
  assert.equal(close005.world.dramaturgia.completedEpisodes.includes('005'), false);

  // Cup 007 closure without lid removal / door / key prerequisites stays incomplete
  let w007 = enterEpisode(createInitialWorldState(), '007');
  w007 = { ...w007, encounter007: { ...w007.encounter007, stepId: 'm007_decisao_limiar' } };
  const close007 = advancePortal1Morning(w007, '007', 'testar_trinco_007');
  assert.equal(close007.world.dramaturgia.sceneRuntime.scene007BlackLidRemoved, false);
  assert.equal(close007.world.dramaturgia.completedEpisodes.includes('007'), false);

  // Cup 009 closure without silent pour & chair creak prerequisites stays incomplete
  let w009 = enterEpisode(createInitialWorldState(), '009');
  w009 = { ...w009, encounter009: { ...w009.encounter009, stepId: 'm009_trono_cadeira' } };
  const close009 = advancePortal1Morning(w009, '009', 'falar_fecho_009');
  assert.equal(close009.world.dramaturgia.sceneRuntime.scene009SilentPourDone, false);
  assert.equal(close009.world.dramaturgia.completedEpisodes.includes('009'), false);
});

test('Gameplay Spec §11: shouldApplyAssistedStep cancels on manual intervention, episode shift, phase change, or perspective shift', () => {
  const w = enterEpisode(createInitialWorldState(), '004');
  const origin = {
    runId: 7,
    episodeId: w.dramaturgia.activeEpisodeId,
    perspective: w.perspective,
    visitPhase: w.visit.phase,
  };

  assert.equal(shouldApplyAssistedStep(origin, 7, w), true);
  // Manual manipulation bumps runId -> immediate cancellation
  assert.equal(shouldApplyAssistedStep(origin, 8, w), false);
  // Changing episode -> timers from 004 can NEVER mutate 005
  const w005 = enterEpisode(w, '005');
  assert.equal(shouldApplyAssistedStep(origin, 7, w005), false);
  // Leaving the café (visit phase change) -> cancels immediately
  const wDeparted = { ...w, visit: { ...w.visit, phase: 'departed' as const } };
  assert.equal(shouldApplyAssistedStep(origin, 7, wDeparted), false);
  // Changing perspective -> cancels unless explicitly allowed
  const wCounter = { ...w, perspective: 'bancada' as const };
  assert.equal(shouldApplyAssistedStep(origin, 7, wCounter), false);
  assert.equal(shouldApplyAssistedStep(origin, 7, wCounter, { allowPerspectiveChange: true }), true);
});

test('Gameplay Spec §2: grab-offset helpers prevent center-snapping jumps on off-center pointer touch', () => {
  const objStart = { x: 44, y: 62 };
  const touchOffCenter = { x: 49.5, y: 58.25 };
  const offset = computeGrabOffset(objStart, touchOffCenter);

  // Immediately on pointerdown, applying offset yields the exact original object position (zero snap)
  const atGrab = applyGrabOffset(touchOffCenter, offset, { xMin: 10, xMax: 90, yMin: 20, yMax: 85 });
  assert.equal(atGrab.x, objStart.x);
  assert.equal(atGrab.y, objStart.y);

  // Moving pointer by (+6, -4) moves object smoothly by (+6, -4)
  const afterMove = applyGrabOffset(
    { x: touchOffCenter.x + 6, y: touchOffCenter.y - 4 },
    offset,
    { xMin: 10, xMax: 90, yMin: 20, yMax: 85 }
  );
  assert.equal(afterMove.x, 50);
  assert.equal(afterMove.y, 58);

  // Clamps gracefully at stage boundaries
  const atEdge = applyGrabOffset(
    { x: 120, y: 5 },
    offset,
    { xMin: 10, xMax: 90, yMin: 20, yMax: 85 }
  );
  assert.equal(atEdge.x, 90);
  assert.equal(atEdge.y, 20);
});

test('Gameplay Spec §15 & §17: resolveBodeBehavioralRegime transitions cleanly across cotidiano, atencao, manifestacao, and retorno', () => {
  // Cup 002: arrival = cotidiano -> spoon/partial cloth = atencao -> full filtered contrast = manifestacao -> settled = retorno
  let w002 = enterEpisode(createInitialWorldState(), '002');
  assert.equal(resolveBodeBehavioralRegime(w002), 'cotidiano');

  w002 = rotateSpoonIn002(w002, 72).world;
  assert.equal(resolveBodeBehavioralRegime(w002), 'atencao');

  w002 = setClothCoverageIn002(w002, 0.65).world;
  assert.equal(resolveBodeBehavioralRegime(w002), 'manifestacao');

  const w002Settled = {
    ...w002,
    encounter002: { ...w002.encounter002, reflectionSmileState: 'settled_true' as const },
  };
  assert.equal(resolveBodeBehavioralRegime(w002Settled), 'retorno');

  // Cup 003: uncorked Medo reappearance triggers manifestacao stillness; shelving jar returns to retorno
  let w003 = enterEpisode(createInitialWorldState(), '003');
  assert.equal(resolveBodeBehavioralRegime(w003), 'cotidiano');
  const w003Medo = {
    ...w003,
    encounter003: { ...w003.encounter003, medoReappeared: true, medoSpokenByProtagonist: false },
  };
  assert.equal(resolveBodeBehavioralRegime(w003Medo), 'manifestacao');
  const w003Shelved = {
    ...w003Medo,
    encounter003: { ...w003Medo.encounter003, jarPlacedOnShelf: true },
  };
  assert.equal(resolveBodeBehavioralRegime(w003Shelved), 'retorno');
});

test('Gameplay Spec §16: isBodeCupLifted unifies rendered drinking pose with tabletop cup visibility', () => {
  assert.equal(isBodeCupLifted('beber', null, 'inicio'), true);
  assert.equal(isBodeCupLifted('repouso', null, 'inicio'), false);
  assert.equal(isBodeCupLifted('escuta', null, 'inicio'), false);
});

test('Gameplay Spec §23: Cup 002 optical contrast is non-monotonic (excessive glare and excessive darkness both reduce clarity)', () => {
  let w = enterEpisode(createInitialWorldState(), '002');
  w = advanceEncounter002(w, 'olhar_mesa_002').world;
  w = advanceEncounter002(w, 'girar_colher_002').world;

  // 1. Excessive direct glare (unfiltered overhead lamp) obscures anomaly
  const harsh = evaluateLightReflectionStudy002(w);
  assert.equal(harsh.contourClarity, 'obscured_by_glare');

  // 2. Balanced contrast (intermediate cloth filters overhead lamp + spoon deflected off specular glare)
  const angledW = rotateSpoonIn002(w, 72).world;
  const balancedW = setClothCoverageIn002(angledW, 0.65).world;
  const balanced = evaluateLightReflectionStudy002(balancedW);
  assert.equal(balanced.contourClarity, 'filtered_legible');
  assert.ok(balanced.anomalousElementClarity >= 0.78);

  // 3. Excessive darkness (overhead smothered at c=1 AND candle extinguished) loses contrast & reduces clarity
  const smotheredW = setClothCoverageIn002(balancedW, 1.0).world;
  const darkW = {
    ...smotheredW,
    tableObjects: {
      ...smotheredW.tableObjects,
      vela: { ...smotheredW.tableObjects.vela, active: false },
    },
  };
  const dark = evaluateLightReflectionStudy002(darkW);
  assert.equal(dark.contourClarity, 'obscured_by_darkness');
  assert.ok(
    dark.anomalousElementClarity < balanced.anomalousElementClarity - 0.4,
    'excessive darkness must reduce anomalous contour clarity compared to balanced contrast'
  );
});

test('§25 Cup 004: does not register comparison while visually ambiguous, registers clearly side-by-side, and reverses cleanly', () => {
  let w = enterEpisode(createInitialWorldState(), '004');
  w = {
    ...w,
    tableObjects: {
      ...w.tableObjects,
      xicara: { ...w.tableObjects.xicara, x: 380, y: 455 },
    },
    encounter004: {
      ...w.encounter004,
      stepId: 'm004_reflexo_traco',
      reflectionPhase: 3,
      secondCupPos: { x: 820, y: 455 },
      cupsCompared: false,
    },
  };

  // Ambiguous mid-distance (~1.44x saucer clearance) should NOT prematurely register cupsCompared
  const ambiguous = moveSecondCupIn004(w, 675, 455);
  const ambiguousEval = evaluateCup004Correspondence(ambiguous.world);
  assert.ok(ambiguousEval.stageSeparationRatio > 1.38);
  assert.equal(ambiguous.world.encounter004.cupsCompared, false);

  // Clear side-by-side proximity (<= 1.38x, correspondenceStrength >= 0.72) registers comparison cleanly
  const clear = moveSecondCupIn004(ambiguous.world, 620, 455);
  const clearEval = evaluateCup004Correspondence(clear.world);
  assert.ok(clearEval.stageSeparationRatio <= 1.38);
  assert.ok(clearEval.correspondenceStrength >= 0.72);
  assert.equal(clear.world.encounter004.cupsCompared, true);

  // Separating cups again reduces live visual correspondence while preserving narrative discovery memory
  const separated = moveSecondCupIn004(clear.world, 830, 455);
  const sepEval = evaluateCup004Correspondence(separated.world);
  assert.ok(sepEval.correspondenceStrength < 0.25);
  assert.equal(separated.world.encounter004.cupsCompared, true);
});

test('§26 Cup 005: napkin degrades progressively before tearing and out-of-order chalk erasing guides calmly', () => {
  assert.equal(resolveCup005NapkinWearStage(0, 'intact'), 'dry');
  assert.equal(resolveCup005NapkinWearStage(0.2, 'intact'), 'stained');
  assert.equal(resolveCup005NapkinWearStage(0.45, 'intact'), 'creased');
  assert.equal(resolveCup005NapkinWearStage(0.75, 'intact'), 'fraying');
  assert.equal(resolveCup005NapkinWearStage(0.9, 'intact'), 'torn');
  assert.equal(resolveCup005NapkinWearStage(0.1, 'torn_sticky'), 'torn');

  let w = enterEpisode(createInitialWorldState(), '005');
  w = {
    ...w,
    encounter005: {
      ...w.encounter005,
      stepId: 'm005_quadro_sim',
      chalkStage: 'full_inscription',
    },
  };
  const outOfOrder = wipeChalkRegionIn005(w, 'main', 2);
  assert.equal(outOfOrder.changed, false);
  assert.match(outOfOrder.world.lastObservation, /olhar do Bode|linha menor/i);
  assert.doesNotMatch(outOfOrder.world.lastObservation, /erro|inválid|proibid/i);
});

test('§28 & §31 Catalog Authority: PORTAL1_CUPS 007 does not claim free cellar access and 010 reflects closed low door', () => {
  const c007 = PORTAL1_CUPS.find((c) => c.id === '007');
  const c010 = PORTAL1_CUPS.find((c) => c.id === '010');
  assert.ok(c007 && c010);

  const c007Text = `${c007.situation} ${c007.gesturePrompt} ${c007.transformation} ${c007.vestigeNote}`;
  assert.doesNotMatch(c007Text, /acesso livre|deixou de estar trancada|trinco cede/i);
  assert.match(c007Text, /tampa preta|vapor escuro|chave enferrujada|sem se abrir|permaneceu fechada/i);

  const c010Text = `${c010.situation} ${c010.gesturePrompt} ${c010.transformation} ${c010.vestigeNote}`;
  assert.doesNotMatch(c010Text, /entreaberta|Não fui guardado por maldade/i);
  assert.match(c010Text, /porta baixa fechada|cinco sinais|soleira/i);

  // Honest completion recognition for 007 (stepped_back or latchTested) and 008 (observedWithoutDrinking)
  let w007 = enterEpisode(createInitialWorldState(), '007');
  const snap007 = evaluateTableSimulation(w007.tableObjects, 0);
  assert.equal(isCupGestureSatisfiedByWorld('007', w007, snap007), false);
  w007 = { ...w007, encounter007: { ...w007.encounter007, outcome: 'stepped_back' } };
  assert.equal(isCupGestureSatisfiedByWorld('007', w007, snap007), true);

  let w008 = enterEpisode(createInitialWorldState(), '008');
  const snap008 = evaluateTableSimulation(w008.tableObjects, 0);
  assert.equal(isCupGestureSatisfiedByWorld('008', w008, snap008), false);
  w008 = { ...w008, encounter008: { ...w008.encounter008, observedWithoutDrinking: true } };
  assert.equal(isCupGestureSatisfiedByWorld('008', w008, snap008), true);
});

test('§31 Cup 010: accessible sound descriptor exposes origin, distance, quality, and sequence for all 5 events', () => {
  const events = ['scratch', 'nao', 'chega', 'eu_avisei', 'final_knock'] as const;
  events.forEach((ev, idx) => {
    const far = describeCup010SoundEvent(ev, 'table');
    const near = describeCup010SoundEvent(ev, 'behind_chair_door');
    assert.equal(far.stepNumber, idx + 1);
    assert.equal(near.stepNumber, idx + 1);
    assert.equal(far.sequenceLabel, `Sinal ${idx + 1} de 5`);
    assert.match(far.originLabel, /distância/i);
    assert.match(near.originLabel, /Próximo/i);
    assert.notEqual(far.qualityLabel, near.qualityLabel);
  });
});

test('Consolidation Bloco A #1: Rejected morning conclusions NEVER strand world in silencio_livre or lingering', () => {
  // Cup 004 rejected closure keeps stepId & visit.phase intact
  let w004 = enterEpisode(createInitialWorldState(), '004');
  w004 = { ...w004, encounter004: { ...w004.encounter004, stepId: 'm004_comparacao' } };
  const r004 = advancePortal1Morning(w004, '004', 'falar_fecho_004');
  assert.equal(r004.rejected, true);
  assert.equal(r004.world.encounter004.stepId, 'm004_comparacao');
  assert.equal(r004.world.encounter004.conversationFinished, false);
  assert.notEqual(r004.world.visit.phase, 'lingering');

  // Cup 011 rejected closure before animal drinks keeps stepId & visit.phase intact
  let w011 = enterEpisode(createInitialWorldState(), '011');
  w011 = { ...w011, encounter011: { ...w011.encounter011, stepId: 'm011_animal_bebe', animalState: 'sniffing' } };
  const r011 = advancePortal1LateMorning(w011, '011', 'c011_concluir');
  assert.equal(r011.world.encounter011.stepId, 'm011_animal_bebe');
  assert.notEqual(r011.world.visit.phase, 'lingering');
  assert.equal(r011.world.dramaturgia.completedEpisodes.includes('011'), false);
});

test('Consolidation Bloco B #5 & #9: Contextual detail camera targets real per-morning objects and Cup 014 orbits coherently', () => {
  // Contextual detail options exist for investigative mornings with distinct focal targets
  const opts003 = getContextualDetailOptionsForEpisode('003');
  assert.ok(opts003.some((o) => o.id === 'board'));
  assert.ok(opts003.some((o) => o.id === 'jar'));
  assert.ok(opts003.some((o) => o.id === 'crack'));

  const camBoard = resolveContextualDetailCamera({
    episodeId: '003',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'board',
  });
  const camJar = resolveContextualDetailCamera({
    episodeId: '003',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'jar',
  });
  assert.ok(camBoard.scale >= 1.25);
  assert.notEqual(camBoard.transform, camJar.transform);

  const camBoth004 = resolveContextualDetailCamera({
    episodeId: '004',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'both',
  });
  const camCup2004 = resolveContextualDetailCamera({
    episodeId: '004',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'cup2',
  });
  assert.notEqual(camBoth004.transform, camCup2004.transform);

  // Cup 014 coherent cylindrical projection: 0° = marked_front, 90° = oblique, 180° = intact_front with back-rim hint
  const p0 = resolveMarkedCupPerspective014(0);
  const p90 = resolveMarkedCupPerspective014(90);
  const p180 = resolveMarkedCupPerspective014(180);
  assert.equal(p0.perspective, 'marked_front');
  assert.equal(p0.chipOnFrontArc, true);
  assert.ok(p0.chipFrontOpacity > 0.9);
  assert.equal(p90.perspective, 'oblique_transition');
  assert.equal(p180.perspective, 'intact_front');
  assert.equal(p180.chipOnFrontArc, false);
  assert.equal(p180.chipFrontOpacity, 0);
  assert.ok(p180.chipBackRimHint > 0.3);
  assert.notEqual(p0.handleSin, p180.handleSin);
});

test('Consolidation Bloco C #12 & #14: Directional architectural transitions & Cup 010 proximity acoustics', () => {
  const enter = resolvePerspectiveTransition('rua', 'sala');
  const toCounter = resolvePerspectiveTransition('mesa', 'bancada');
  const toTable = resolvePerspectiveTransition('bancada', 'mesa');
  const backOut = resolvePerspectiveTransition('sala', 'rua');
  assert.equal(enter.direction, 'forward');
  assert.equal(toCounter.direction, 'left');
  assert.equal(toTable.direction, 'right');
  assert.equal(backOut.direction, 'back');
  assert.notEqual(toCounter.gradientAngle, toTable.gradientAngle);

  // Cup 010 proximity acoustics: behind_chair_door is brighter, louder, tighter reflection than table
  const far = resolveSpatialDoorAcoustics('table');
  const near = resolveSpatialDoorAcoustics('behind_chair_door');
  assert.ok(near.lowpassHz > far.lowpassHz * 2);
  assert.ok(near.gainMultiplier > far.gainMultiplier * 1.5);
  assert.ok(near.speechVolumeScale > far.speechVolumeScale * 1.5);
  assert.ok(near.reflectionDelaySec < far.reflectionDelaySec);
  assert.ok(near.scratchBandpassHz > far.scratchBandpassHz);
});

test('Consolidation Bloco D #15: Cup 011 preserves drinking memory if bowl or cloth is adjusted after drinking', () => {
  let w = enterEpisode(createInitialWorldState(), '011');
  w = placeWaterBowlIn011(w, { x: 75, y: 74 }).world;
  w = placeCleanClothIn011(w, { x: 82, y: 76 }).world;
  w = stepBackAndGiveSpaceIn011(w).world;
  assert.equal(evaluateAnimalPresence011(w).stage, 'approaching');
  w = advanceAnimalDrinkingIn011(w).world;
  assert.equal(w.encounter011.animalState, 'drinking');
  assert.equal(evaluateAnimalPresence011(w).stage, 'consumption');
  assert.ok((w.encounter011.waterLevel ?? 1) < 0.7);

  // Gently moving bowl or cloth anywhere AFTER drinking MUST preserve narrative drinking memory & closure readiness
  w = placeWaterBowlIn011(w, { x: 24, y: 40 }).world;
  w = placeCleanClothIn011(w, { x: 20, y: 38 }).world;
  assert.equal(w.encounter011.bowlPlacedNearDoor, true);
  assert.equal(w.encounter011.clothPlacedBesideBowl, true);
  assert.equal(w.encounter011.animalState, 'drinking');
  assert.ok((w.encounter011.waterLevel ?? 1) < 0.7);

  const closed = advancePortal1LateMorning(w, '011', 'c011_concluir');
  assert.equal(closed.rejected, undefined);
  assert.equal(closed.world.dramaturgia.completedEpisodes.includes('011'), true);
});

test('Consolidation Bloco D #16: Cup 012 allows free displacement before visible salt, modifies flame AFTER oscillation, and prevents involuntary re-triggering', () => {
  let w = enterEpisode(createInitialWorldState(), '012');
  // Small displacement before reaching visible salt crystals stays none
  const preContact = moveCupToSaltBoundaryIn012(w, SALT_CONTACT_THRESHOLD_012 - 2);
  assert.equal(preContact.world.encounter012.boundaryStage ?? 'none', 'none');
  assert.equal(preContact.world.encounter012.flameStabilized, false);

  // Crossing into visible salt crystals with staged causality enters resistance; flame & voice MUST NOT fire yet
  const atSalt = moveCupToSaltBoundaryIn012(preContact.world, SALT_BOUNDARY_X_012, { staged: true });
  assert.equal(atSalt.world.encounter012.boundaryStage, 'resistance');
  assert.equal(atSalt.world.encounter012.flameStabilized, false);
  assert.equal(atSalt.world.encounter012.voiceSpokeCalmly, false);

  // Resistance -> Oscillation: flame STILL waiting until oscillation completes
  const osc = advanceBoundaryCausalityStageIn012(atSalt.world);
  assert.equal(osc.world.encounter012.boundaryStage, 'oscillation');
  assert.equal(osc.world.encounter012.flameStabilized, false);
  assert.equal(osc.world.encounter012.voiceSpokeCalmly, false);

  // Oscillation -> Stabilized: flame settles and calm voice speaks strictly now
  const stab = advanceBoundaryCausalityStageIn012(osc.world);
  assert.equal(stab.world.encounter012.boundaryStage, 'stabilized');
  assert.equal(stab.world.encounter012.flameStabilized, true);
  assert.equal(stab.world.encounter012.voiceSpokeCalmly, true);

  // Re-touching salt line AFTER discovery MUST NOT replay full resistance/oscillation sequence
  const retouch = moveCupToSaltBoundaryIn012(stab.world, SALT_BOUNDARY_X_012 + 2);
  assert.equal(retouch.world.encounter012.boundaryStage, 'stabilized');
  assert.equal(retouch.world.encounter012.flameStabilized, true);
  assert.equal(retouch.audioCue, 'none');
});

test('Consolidation Bloco D #17: Cup 015 knife blade geometry transforms with rotation/scale and defers cleaning until cup moves freely', () => {
  const b0 = getKnifeBladeContactPoint015({ x: 50, y: 50 }, { angleDeg: 0, scale: 1 });
  const bRot = getKnifeBladeContactPoint015({ x: 50, y: 50 }, { angleDeg: -90, scale: 1 });
  assert.notEqual(b0.x, bRot.x);
  assert.notEqual(b0.y, bRot.y);

  // Inverse center calculation places the blade tip right on the exact curve midpoint
  let w = enterEpisode(createInitialWorldState(), '015');
  w = testCupCordTensionIn015(w, { x: 40, y: 74 }).world;
  const cupPos = { x: w.encounter015.cupX ?? 42, y: w.encounter015.cupY ?? 72 };
  const geo = computeCordGeometry015(w.encounter015);
  const centerForCut = getKnifeCenterForBladePoint015(geo.curveMidpoint, {
    angleDeg: -14,
    scale: 1,
  });
  const reconstructedBlade = getKnifeBladeContactPoint015(centerForCut, {
    angleDeg: -14,
    scale: 1,
  });
  assert.ok(Math.hypot(reconstructedBlade.x - geo.curveMidpoint.x, reconstructedBlade.y - geo.curveMidpoint.y) < 0.05);
  assert.equal(isKnifeOnCordZone015(centerForCut, cupPos, { angleDeg: -14, scale: 1 }), true);

  // Cutting the cord leaves knife on_table until player moves the cup freely
  const afterCut = cutCordWithCleanKnifeIn015(w, 'player', centerForCut);
  assert.equal(afterCut.changed, true);
  assert.equal(afterCut.world.encounter015.cordCut, true);
  assert.equal(afterCut.world.encounter015.bodeKnifeStage, 'on_table');

  const afterMove = moveCupFreelyAfterCutIn015(afterCut.world, { x: 64, y: 66 });
  assert.equal(afterMove.world.encounter015.cupMovedFreelyAfterCut, true);
  assert.equal(afterMove.world.encounter015.bodeKnifeStage, 'cleaning');
});

test('Consolidation Bloco F #20–#26: Ruptura I cloth stages, stone grounding, per-vestige rhythms, and non-simultaneous silence sequence', () => {
  // 5-stage heavy material cloth reveal
  const s0 = resolveRuptura1ClothState(0, false);
  const s1 = resolveRuptura1ClothState(0.24, false);
  const s2 = resolveRuptura1ClothState(0.52, false);
  const s3 = resolveRuptura1ClothState(0.84, false);
  const s4 = resolveRuptura1ClothState(1, true);
  assert.equal(s0.stage, 'full_cover');
  assert.equal(s1.stage, 'first_fold');
  assert.equal(s2.stage, 'partial_shift');
  assert.equal(s3.stage, 'partially_revealed');
  assert.equal(s4.stage, 'uncovered');
  assert.equal(s4.restingBesideFrame, true);
  assert.ok(s0.glassRevealFraction < s1.glassRevealFraction);
  assert.ok(s1.glassRevealFraction < s2.glassRevealFraction);
  assert.ok(s2.glassRevealFraction < s3.glassRevealFraction);
  assert.equal(s4.glassRevealFraction, 1);

  // Distinct per-vestige rhythms (faca_limpa is brisker than cadeira_vazia and silencio; reducedMotion settles immediately)
  const rKnife = resolveRuptura1ManifestRhythm('faca_limpa', false);
  const rChair = resolveRuptura1ManifestRhythm('cadeira_vazia', false);
  const rSilence = resolveRuptura1ManifestRhythm('silencio', false);
  const rReduced = resolveRuptura1ManifestRhythm('silencio', true);
  assert.ok(rKnife.confirmMs < rChair.confirmMs);
  assert.ok(rChair.confirmMs < rSilence.confirmMs);
  assert.equal(rReduced.confirmMs, 0);

  // Silence path is sequential (never dumps all fragments at once)
  const sil0 = resolveSilenceMirrorSequence(0);
  const sil1 = resolveSilenceMirrorSequence(1);
  const sil2 = resolveSilenceMirrorSequence(2);
  assert.equal(sil0.stageName, 'stillness_and_light');
  assert.equal(sil0.jarEcho, 0);
  assert.equal(sil0.knifeEcho, 0);
  assert.equal(sil0.cupEcho, 0);
  assert.equal(sil1.stageName, 'emerging_fragments');
  assert.ok(sil1.jarEcho > 0.3);
  assert.ok(sil1.knifeEcho > 0.3);
  assert.equal(sil2.stageName, 'settled_recognition');
  assert.ok(sil2.chairEcho > 0.35);
  assert.ok(sil2.cupEcho > 0.5);

  // Grounding coordinates exist for all 9 stone floor vestiges
  assert.equal(Object.keys(RUPTURA1_STONE_GROUNDING).length, 9);
});

test('Consolidation Bloco G #27–#30: O Exílio verbatim prose & scroll persistence, brief passage, reload sanitization, and Portal I permanence', () => {
  // Verbatim final sentence of Desvelamento I — O Exílio
  const lastBlock = DESVELAMENTO_I_EXILIO_BLOCKS[DESVELAMENTO_I_EXILIO_BLOCKS.length - 1];
  assert.equal(lastBlock.kind, 'italic');
  assert.equal(
    lastBlock.text,
    'Na manhã seguinte, tentei colocar cada coisa no lugar. Foi assim que descobri o tamanho do meu medo.'
  );

  // Reading scroll & typography preferences persist cleanly across hydrateWorldState
  let w = createInitialWorldState();
  w = saveAnatomiaReadingProgress(w, 'nigredo_1_exilio', 0.427);
  w = updateAnatomiaReaderPrefs(w, { readerFontScale: 'large', readerLineSpacing: 'normal' });
  const reloaded = hydrateWorldState(JSON.parse(JSON.stringify(w)));
  assert.equal(reloaded.personalNotebook.anatomiaReadingPositions?.nigredo_1_exilio, 0.427);
  assert.equal(reloaded.personalNotebook.readerFontScale, 'large');
  assert.equal(reloaded.personalNotebook.readerLineSpacing, 'normal');

  // Interrupted transient states sanitize cleanly on reload without fabricating completions
  const interrupted = hydrateWorldState({
    ...w,
    dramaturgia: {
      ...w.dramaturgia,
      ruptura1Uncovered: true,
      ruptura1Stage: 'object_approached',
      ruptura1ChosenObject: 'faca_limpa',
    },
    encounter012: {
      ...w.encounter012,
      boundaryStage: 'oscillation',
      cupPositionX: 48,
      flameStabilized: true,
    },
    encounter015: {
      ...w.encounter015,
      cordCut: true,
      cupMovedFreelyAfterCut: false,
      bodeKnifeStage: 'cleaning',
    },
    encounter007: {
      ...w.encounter007,
      spatialZone: 'table',
      spatialStage: 'hall_mid',
      spatialWalkTarget: 'cellar_threshold',
    },
    encounter004: {
      ...w.encounter004,
      saucerDropsPoured: false,
      catTrajectoryPhase: 'approaching_saucer',
    },
  });
  assert.equal(interrupted.dramaturgia.ruptura1Stage, 'uncovered');
  assert.equal(interrupted.dramaturgia.ruptura1ChosenObject, null);
  assert.equal(interrupted.dramaturgia.completedEpisodes.includes('ruptura_1'), false);
  assert.equal(interrupted.encounter012.boundaryStage, 'none');
  assert.equal(interrupted.encounter012.flameStabilized, false);
  assert.equal(interrupted.encounter015.bodeKnifeStage, 'on_table');
  assert.equal(interrupted.encounter007.spatialStage, 'table');
  assert.equal(interrupted.encounter007.spatialWalkTarget, null);
  assert.equal(interrupted.encounter004.catTrajectoryPhase, 'absent');

  // Brief interval passage preserves departure guards and enters next morning cleanly
  let w011Done = enterEpisode(createInitialWorldState(), '011');
  w011Done = placeWaterBowlIn011(w011Done, { x: 75, y: 74 }).world;
  w011Done = placeCleanClothIn011(w011Done, { x: 82, y: 76 }).world;
  w011Done = stepBackAndGiveSpaceIn011(w011Done).world;
  w011Done = advanceAnimalDrinkingIn011(w011Done).world;
  w011Done = advancePortal1LateMorning(w011Done, '011', 'c011_concluir').world;
  const departed = completeFarewellToInterval(departCurrentVisit(w011Done));
  assert.equal(departed.visit.intervalStage, 'street');
  const nextMorning = briefPassageToNextMorning(departed);
  assert.equal(nextMorning.dramaturgia.activeEpisodeId, '012');
  assert.equal(nextMorning.visit.phase, 'active');

  // Portal I permanence check & Portal II 018 stays reference_only
  assert.equal(isPortal1Complete(w), false);
  const completedP1 = {
    ...w,
    dramaturgia: {
      ...w.dramaturgia,
      completedEpisodes: ['017', 'ruptura_1'] as typeof w.dramaturgia.completedEpisodes,
    },
  };
  assert.equal(isPortal1Complete(completedP1), true);
  assert.equal(getEpisodeImplementationStatus('018'), 'reference_only');
});

test('Bloco I Item 1: Direct traversal from Cup 017 activates ruptura_1 without mutating navigateToPerspective', () => {
  const base = enterEpisode(createInitialWorldState(), '017');
  // Before 017 is concluded, traversal to Ruptura I must be refused
  const blocked = beginRuptura1TraversalFrom017(base);
  assert.equal(blocked.entered, false);
  assert.equal(blocked.world.dramaturgia.activeEpisodeId, '017');

  // After all 001..017 mornings are concluded, navigateToPerspective still preserves activeEpisodeId,
  // while beginRuptura1TraversalFrom017 legitimately enters ruptura_1 at limiar
  const all17Completed = {
    ...base,
    dramaturgia: {
      ...base.dramaturgia,
      completedEpisodes: [
        '001', '002', '003', '004', '005', '006', '007', '008', '009',
        '010', '011', '012', '013', '014', '015', '016', '017',
      ] as typeof base.dramaturgia.completedEpisodes,
    },
  };
  const onlyNav = navigateToPerspective(all17Completed, 'limiar');
  assert.equal(onlyNav.dramaturgia.activeEpisodeId, '017');

  const traversed = beginRuptura1TraversalFrom017(all17Completed);
  assert.equal(traversed.entered, true);
  assert.equal(traversed.world.dramaturgia.activeEpisodeId, 'ruptura_1');
  assert.equal(traversed.world.perspective, 'limiar');
  assert.equal(traversed.world.visit.phase, 'active');

  // Mirror cloth pull works immediately inside ruptura_1
  const uncovered = applyEpisodeAction(traversed.world, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(uncovered.dramaturgia.ruptura1Uncovered, true);
});

test('Bloco I Items 2 & 3: Safe hydration for Cup 015 cleaning resume and Cup 006 legacy vs new saves', () => {
  const w0 = createInitialWorldState();
  const w015 = enterEpisode(w0, '015');

  // Item 2: Interrupted Cup 015 cleaning (cord cut + cup moved freely + knife NOT yet put away) resumes in cleaning
  const resumed015 = hydrateWorldState({
    ...w015,
    encounter015: {
      ...w015.encounter015,
      cordCut: true,
      cupMovedFreelyAfterCut: true,
      bodePutKnifeAway: false,
      bodeKnifeStage: 'cleaning',
    },
  });
  assert.equal(resumed015.encounter015.bodeKnifeStage, 'cleaning');
  assert.equal(resumed015.encounter015.bodePutKnifeAway, false);

  // Corrupted save with bodeKnifeStage='put_away' while bodePutKnifeAway=false self-heals to 'cleaning'
  const healed015 = hydrateWorldState({
    ...w015,
    encounter015: {
      ...w015.encounter015,
      cordCut: true,
      cupMovedFreelyAfterCut: true,
      bodePutKnifeAway: false,
      bodeKnifeStage: 'put_away',
    },
  });
  assert.equal(healed015.encounter015.bodeKnifeStage, 'cleaning');

  // Completing cleanup sets bodePutKnifeAway=true and bodePose='repouso'
  const finished015 = finishBodeKnifeCleanupIn015(healed015);
  assert.equal(finished015.world.encounter015.bodePutKnifeAway, true);
  assert.equal(finished015.world.encounter015.bodeKnifeStage, 'put_away');
  assert.equal(finished015.world.encounter015.bodePose, 'repouso');

  // Item 3: Legacy Cup 006 save (without new observedCupPerspectives/mirrorJawObserved fields) hydrates from legacy flags,
  // whereas new save explicitly preserving partial observations NEVER auto-fills interior_dark or mirrorJawObserved
  const legacy006 = hydrateWorldState({
    ...w0,
    encounter006: {
      stepId: 'm006_porcelana_espelho',
      cupInspected: true,
      mirrorInspected: true,
      cupAngle: 0,
      mirrorAngle: 0,
    } as unknown as typeof w0.encounter006,
  });
  assert.ok(legacy006.encounter006.observedCupPerspectives?.includes('exterior_white'));
  assert.ok(legacy006.encounter006.observedCupPerspectives?.includes('interior_dark'));
  assert.equal(legacy006.encounter006.mirrorJawObserved, true);

  const partialNew006 = hydrateWorldState({
    ...w0,
    encounter006: {
      ...w0.encounter006,
      cupInspected: true,
      observedCupPerspectives: ['exterior_white'],
      mirrorInspected: true,
      mirrorJawObserved: false,
    },
  });
  assert.deepEqual(partialNew006.encounter006.observedCupPerspectives, ['exterior_white']);
  assert.equal(partialNew006.encounter006.mirrorJawObserved, false);
});

test('Bloco I Items 4 & 5: Cup 015 blade-edge contact rejects handle/wide misses & Ruptura I rhythm guarantees Moment 2 visibility', () => {
  const w15 = enterEpisode(createInitialWorldState(), '015');
  const geo = computeCordGeometry015(w15.encounter015);
  const cupPos = { x: w15.encounter015.cupX ?? 38, y: w15.encounter015.cupY ?? 58 };

  // Center positioned so blade touches curve midpoint hits cleanly
  const exactCenter = getKnifeCenterForBladePoint015(geo.curveMidpoint, {
    angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
    scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
  });
  assert.equal(
    isKnifeOnCordZone015(exactCenter, cupPos, {
      angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
      scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
    }),
    true
  );

  // Knife shifted 8% above the cord must miss with tightened 4.2% tolerance
  assert.equal(
    isKnifeOnCordZone015({ x: exactCenter.x, y: exactCenter.y - 8 }, cupPos, {
      angleDeg: KNIFE_SPRITE_GEOMETRY_015.dragAngleDeg,
      scale: KNIFE_SPRITE_GEOMETRY_015.dragScale,
    }),
    false
  );

  // Item 5: Ruptura I manifest rhythm enforces confirmMs >= moment2Ms + transitionMs for all vestiges & motion prefs
  for (const vestigeId of ['faca_limpa', 'cadeira_vazia', 'lampiao', 'silencio'] as const) {
    for (const reducedMotion of [false, true]) {
      const r = resolveRuptura1ManifestRhythm(vestigeId, reducedMotion);
      assert.ok(
        r.confirmMs >= r.moment2Ms + r.transitionMs,
        `vestige=${vestigeId} reduced=${reducedMotion}: confirmMs (${r.confirmMs}) must be >= moment2Ms (${r.moment2Ms}) + transitionMs (${r.transitionMs})`
      );
    }
  }
});

test('Bloco III #16–#17 & Bloco IV #20–#29: Architectural continuity anchors, persistent POIs, and all 10 pictorial mirror memory specs', () => {
  // #16: Architectural transitions bind departing room paintings & shared focal origins across every corridor
  const corridors: Array<[string, string, string]> = [
    ['rua', 'sala', 'entrada_salao'],
    ['sala', 'mesa', 'salao_mesa'],
    ['mesa', 'bancada', 'mesa_bancada'],
    ['bancada', 'mesa', 'bancada_mesa'],
    ['sala', 'limiar', 'salao_porta_porao'],
    ['limiar', 'porao', 'soleira_escadaria'],
    ['porao', 'camara', 'escadaria_camara'],
  ];
  for (const [from, to, expectedBridge] of corridors) {
    const spec = resolvePerspectiveTransition(from, to);
    assert.equal(spec.architecturalBridge, expectedBridge);
    assert.ok(spec.sourceAnchorAsset.length > 0);
    assert.ok(spec.focalOrigin.includes('%'));
    assert.ok(spec.departTransform.length > 0);
  }

  // #17: Persistent POIs activate strictly when narratively authorized and never collide with scripted rooms
  const fresh = createInitialWorldState();
  const earlyPois = resolvePersistentCafePOIs(fresh, '002');
  assert.equal(earlyPois.showMedoShelfJar, false);
  assert.equal(earlyPois.showAdultChair, false);
  assert.equal(earlyPois.showCellarDoorRegion, false);

  const midWorld: typeof fresh = {
    ...fresh,
    dramaturgia: {
      ...fresh.dramaturgia,
      medoLabeled: true,
      completedEpisodes: ['001', '002', '003', '004', '005'],
    },
  };
  const midPois006 = resolvePersistentCafePOIs(midWorld, '006');
  assert.equal(midPois006.showMedoShelfJar, true);
  assert.equal(midPois006.showAdultChair, true);
  assert.equal(midPois006.showCellarDoorRegion, true);

  // Scripted chair/door mornings suppress redundant POI duplicates
  const midPois009 = resolvePersistentCafePOIs(midWorld, '009');
  assert.equal(midPois009.showAdultChair, false);
  const midPois007 = resolvePersistentCafePOIs(midWorld, '007');
  assert.equal(midPois007.showCellarDoorRegion, false);

  // #20–#29: All 10 Ruptura I vestiges resolve bespoke 3-moment pictorial mirror compositions
  const all10Vestiges = [
    'faca_limpa',
    'frasco_medo',
    'pano_escuro',
    'cadeira_vazia',
    'xicara_rachada',
    'lamparina',
    'silencio',
    'guardanapo_rasgado',
    'sal',
    'gota_cafe',
  ];
  const seenCompositions = new Set<string>();
  for (const id of all10Vestiges) {
    const mem = resolveRuptura1MirrorMemorySpec(id);
    assert.equal(mem.objectId, id);
    assert.equal(mem.usesPaintedPlate, true);
    assert.equal(mem.momentStages.length, 3);
    assert.equal(mem.preservesAuthorialConstraint, true);
    seenCompositions.add(mem.compositionId);
  }
  assert.equal(seenCompositions.size, 10);
});






