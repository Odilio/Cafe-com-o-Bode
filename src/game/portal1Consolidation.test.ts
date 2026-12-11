import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getAnatomiaUnveiling, isAnatomiaUnveilingUnlocked } from './anatomiaInvisivel';
import { ASSETS } from './assets';
import {
  cafeAudio,
  PROVISIONAL_AUDIO_ASSETS,
  RECORDED_AUDIO_ASSETS,
  resolveAudioFallbackMix,
} from './audio';
import {
  crankGrinderOnTable,
  fillKettleWithHotWaterOnTable,
  pourKettleIntoWorkshopCup,
} from './coffeeWorkshop';
import { applyEpisodeAction, getEpisodeImplementationStatus } from './dramaturgia';
import {
  advanceEncounter001,
  completeSteamStaircaseFormationInEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  moveCupInEncounter001,
  touchCupInEncounter001,
} from './encounter001';
import {
  isBlackCatPresentInCafe,
  moveHeldKettle,
  pickUpKettle,
  resolveSynchronizedBodePose,
  stepFreeKettlePour,
  tiltKettleForPour,
} from './livingWorld';
import { getCafeAuthorialTraces, getRecognizableRuptura1Traces } from './materialObjects';
import { getEncounter002Step } from './mornings';
import {
  advanceAnimalDrinkingIn011,
  advancePortal1LateMorning,
  approachAnimalAbruptlyIn011,
  cutCordWithCleanKnifeIn015,
  finishBodeKnifeCleanupIn015,
  getPortal1LateMorningStep,
  inspectCellarShelfItemIn016,
  inspectSmallChairIn017,
  isKnifeOnCordZone015,
  isShelfItemIlluminated016,
  isValidClothZone011,
  isValidDoorZone011,
  lightLanternIn016,
  moveCupFreelyAfterCutIn015,
  moveCupToSaltBoundaryIn012,
  moveLanternBeamIn016,
  moveTableObjectIn017,
  placeCleanClothIn011,
  placeWaterBowlIn011,
  ringBrassBellIn013,
  rotateMarkedCupIn017,
  DOOR_THRESHOLD_STEP_TARGET_016,
  setCellarDescentViewIn016,
  SHELF_ITEM_POSITIONS_016,
  startSugarActionIn013,
  stepBackAndGiveSpaceIn011,
  testCupCordTensionIn015,
  toggleDoorPerspectiveIn011,
  traceSaltSegmentIn012,
} from './morningsPortal1Late';
import { canEnterRuptura1Chamber, prepareMorningVisitState } from './scenes';
import { DEFAULT_GLOBAL_SETTINGS } from './settings';
import {
  buildShareCardPayload,
  listAvailablePersonalDrawingsForCard,
  resolveAuthorialCardPhrase,
  resolveShareCardArtworkAsset,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
} from './shareCard';
import { createInitialWorldState, hydrateWorldState } from './storage';
import {
  CONSOLIDATED_MORNING_SEQUENCE,
  isConsolidatedMorningId,
  requiresVisitDepartureCycle,
} from './visitLifecycle';

const ROOT = process.cwd();

test('Etapa 1: Default settings deliver full instant text without progressive lock and auto-advance starts disabled', () => {
  assert.equal(DEFAULT_GLOBAL_SETTINGS.textSpeed, 'instant');
  assert.equal(DEFAULT_GLOBAL_SETTINGS.textAnimationEnabled, false);
  assert.equal(DEFAULT_GLOBAL_SETTINGS.autoAdvanceDialogue, false);
});

test('Etapa 2: Cup 001 steam staircase separates readiness from execution, triggers on real cup drag or touch, and ignores micro-jitter', () => {
  let w = createInitialWorldState();
  w = enterCafeIntoEncounter001(w).world;
  while (w.encounter001.stepId !== 'mov6_escutar_trono') {
    const step = getEncounter001Step(w);
    const preferred =
      step.choices.find((c) => c.id === 'aceitar_cafe') ?? step.choices[0];
    assert.ok(preferred, `Expected choice at ${w.encounter001.stepId}`);
    w = advanceEncounter001(w, preferred.id).world;
  }

  assert.equal(w.encounter001.stepId, 'mov6_escutar_trono');
  // Ready, NOT yet triggered or formed
  assert.equal(w.encounter001.steamStaircaseActive, false);
  assert.equal(w.dramaturgia.sceneRuntime.scene001SteamStairsObserved, false);

  // Micro-jitter (< 18px) MUST NOT trigger steam manifestation
  const startX = w.tableObjects.xicara.x;
  const startY = w.tableObjects.xicara.y;
  const jittered = moveCupInEncounter001(w, startX + 4, startY + 2);
  assert.equal(jittered.world.encounter001.steamStaircaseActive, false);

  // Real drag (>= 18px) triggers formation in scene (hesitating -> formed)
  const dragged = moveCupInEncounter001(w, startX + 35, startY + 25);
  assert.equal(dragged.world.encounter001.steamStaircaseActive, true);
  assert.equal(dragged.world.encounter001.steamManifestationPhase, 'hesitating');
  assert.equal(dragged.world.encounter001.stepId, 'mov7_vapor_escada');

  // Completing staged animation marks staircase formed
  const formed = completeSteamStaircaseFormationInEncounter001(dragged.world);
  assert.equal(formed.encounter001.steamManifestationPhase, 'formed');
  assert.equal(formed.dramaturgia.sceneRuntime.scene001SteamStairsObserved, true);

  // Also works via deliberate touch on cup
  const touched = touchCupInEncounter001(w);
  assert.equal(touched.world.encounter001.steamStaircaseActive, true);
});

test('Etapa 3: Authorial traces reflect only real player actions and never fabricate unmade gestures', () => {
  const fresh = createInitialWorldState();
  assert.equal(getCafeAuthorialTraces(fresh).length, 0);
  assert.equal(getRecognizableRuptura1Traces(fresh).length, 0);

  const wWithRealMarks = {
    ...fresh,
    dramaturgia: {
      ...fresh.dramaturgia,
      medoLabeled: true,
    },
    encounter002: {
      ...fresh.encounter002,
      hadFilteredLamp: true,
    },
  };
  const traces = getCafeAuthorialTraces(wWithRealMarks);
  assert.ok(traces.some((t) => t.id === 'frasco_medo_003'));
  assert.ok(traces.some((t) => t.id === 'pano_manchado_002'));
  assert.ok(!traces.some((t) => t.id === 'marcas_005'));
});

test('Etapa 4: Bode 5-level acting synchronization respects priority and canonical title art exists on disk', () => {
  const poseProtected = resolveSynchronizedBodePose({
    episodeId: '001',
    stepId: 'mov6_escutar_trono',
    basePose: 'direcionar_porta',
    hasProtectedManifestation: true,
    servicePoseOverride: 'beber',
    isPouring: false,
    isDwellingInSilence: false,
    isFreeLingering: false,
    activeUnit: null,
    autonomousPose: 'repouso',
  });
  assert.equal(poseProtected, 'direcionar_porta');

  const poseService = resolveSynchronizedBodePose({
    episodeId: '001',
    stepId: 'mov5_pergunta_humana_1',
    basePose: 'repouso',
    hasProtectedManifestation: false,
    servicePoseOverride: 'beber',
    isPouring: false,
    isDwellingInSilence: false,
    isFreeLingering: false,
    activeUnit: null,
    autonomousPose: 'escuta',
  });
  assert.equal(poseService, 'beber');

  const titleArtFile = path.join(ROOT, 'public', ASSETS.bodeTituloCanonico.replace(/^\//, ''));
  assert.ok(fs.existsSync(titleArtFile), `Missing canonical title art at ${titleArtFile}`);
});

test('Etapa 5: Cup 001 is gender-neutral and Cup 002 Bode line contains no gameplay instructions', () => {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  while (w.encounter001.stepId !== 'mov5_pergunta_humana_1') {
    const step = getEncounter001Step(w);
    const preferred =
      step.choices.find((c) => c.id === 'aceitar_cafe') ?? step.choices[0];
    w = advanceEncounter001(w, preferred.id).world;
  }
  const step001 = getEncounter001Step(w);
  const joined001 = [...step001.lines, ...step001.choices.map((c) => c.label)].join(' ');
  assert.ok(!joined001.includes('cansado'), 'Cup 001 copy must remain gender-neutral');

  const w002 = prepareMorningVisitState(createInitialWorldState(), '002');
  const w002Step = getEncounter002Step({
    ...w002,
    encounter002: { ...w002.encounter002, stepId: 'm002_filtrar_luz' },
  });
  const joined002 = w002Step.lines.join(' ');
  assert.ok(!/arraste|clique|bot[aã]o/i.test(joined002), 'Cup 002 Bode speech must stay purely literary');
});

test('Etapa 6: All 9 recorded Portal I audio assets exist on disk and engine stays headless-safe', () => {
  const entries = Object.entries(RECORDED_AUDIO_ASSETS);
  assert.equal(entries.length, 9);
  for (const [, assetPath] of entries) {
    const filePath = path.join(ROOT, 'public', assetPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing audio asset ${filePath}`);
    assert.ok(fs.statSync(filePath).size > 4000, `Audio asset unexpectedly tiny: ${assetPath}`);
  }
  assert.doesNotThrow(() => {
    cafeAudio.preloadPortal1Audio();
    cafeAudio.playHandGrinder();
    cafeAudio.setMorningVariation('017');
  });
});

test('Etapa 7: 1080x1350 share card is strictly authorial by default, opts in non-sealed drawings only, and never leaks private text', () => {
  assert.equal(SHARE_CARD_WIDTH, 1080);
  assert.equal(SHARE_CARD_HEIGHT, 1350);

  let w = createInitialWorldState();
  const secretWriting = 'CONFIDENCIAL_DIARIO_PRIVADO_9981';
  const secretDraft = 'RASCUNHO_SECRETO_7721';
  const secretSealed = 'CARTA_SELADA_SECRETA_4412';

  w = {
    ...w,
    personalNotebook: {
      ...w.personalNotebook,
      writings: [
        {
          id: 'w1',
          episodeId: '001',
          title: 'Confissão',
          body: secretWriting,
          order: 0,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      ],
      draftsByEpisode: {
        '001': {
          episodeId: '001',
          status: 'rascunho',
          data: { prompt001A: secretDraft, prompt001B: '', body001: secretDraft },
          updatedAt: '2026-01-01',
        },
      },
      vestiges: [
        {
          id: 'v_open',
          kind: 'papel_dobrado_004',
          episodeId: '004',
          title: 'Folha solta',
          summary: 'Folha solta',
          location: 'caderno',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
          paper: {
            frontTitle: 'Folha solta',
            frontPromptValues: [''],
            frontBody: 'TEXTO_PRIVADO_NA_FOLHA',
            backPromptValues: [''],
            backBody: '',
            activeSide: 'front',
            foldLevel: 0,
            torn: false,
            keptHalf: 'both',
            inEnvelope: false,
            sealed: false,
            waxColor: 'bordo',
            strokes: [
              {
                id: 's_open_1',
                color: '#d49b4b',
                width: 2,
                points: [
                  { x: 0.1, y: 0.2 },
                  { x: 0.5, y: 0.6 },
                ],
              },
            ],
          },
        },
        {
          id: 'v_sealed',
          kind: 'carta_lacrada_007',
          episodeId: '007',
          title: 'Carta selada',
          summary: 'Carta selada',
          location: 'porta',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
          paper: {
            frontTitle: 'Carta selada',
            frontPromptValues: [''],
            frontBody: secretSealed,
            backPromptValues: [''],
            backBody: '',
            activeSide: 'front',
            foldLevel: 2,
            torn: false,
            keptHalf: 'both',
            inEnvelope: true,
            sealed: true,
            waxColor: 'bordo',
            strokes: [
              {
                id: 's_sealed_1',
                color: '#d49b4b',
                width: 2,
                points: [
                  { x: 0.2, y: 0.2 },
                  { x: 0.8, y: 0.8 },
                ],
              },
            ],
          },
        },
      ],
    },
  };

  // Default card: authorial ONLY, zero drawing, zero private text
  const defaultPayload = buildShareCardPayload(w, '001');
  const serializedDefault = JSON.stringify(defaultPayload);
  assert.equal(defaultPayload.authorialOnly, true);
  assert.equal(defaultPayload.includedDrawingId, null);
  assert.equal(defaultPayload.includedDrawingStrokes, null);
  assert.ok(!serializedDefault.includes(secretWriting));
  assert.ok(!serializedDefault.includes(secretDraft));
  assert.ok(!serializedDefault.includes(secretSealed));
  assert.ok(!serializedDefault.includes('TEXTO_PRIVADO_NA_FOLHA'));

  // Available drawings exclude sealed sheets
  const available = listAvailablePersonalDrawingsForCard(w);
  assert.equal(available.length, 1);
  assert.equal(available[0].id, 'vestige:v_open');

  // Explicit opt-in includes strokes ONLY, never the sheet's private text
  const optedIn = buildShareCardPayload(w, '004', {
    includePersonalDrawing: true,
    drawingId: 'vestige:v_open',
  });
  assert.equal(optedIn.authorialOnly, false);
  assert.equal(optedIn.includedDrawingId, 'vestige:v_open');
  assert.equal(optedIn.includedDrawingStrokes?.length, 1);
  assert.ok(!JSON.stringify(optedIn).includes('TEXTO_PRIVADO_NA_FOLHA'));

  // Attempting to force a sealed drawing id is rejected
  const blockedSealed = buildShareCardPayload(w, '007', {
    includePersonalDrawing: true,
    drawingId: 'vestige:v_sealed',
  });
  assert.equal(blockedSealed.includedDrawingId, null);
  assert.equal(blockedSealed.includedDrawingStrokes, null);
});

test('Etapa 8: All 7 canonical Bode sprites resolve to .webp files present on disk', () => {
  const sprites = [
    ASSETS.bodeRepouso,
    ASSETS.bodeSorriso,
    ASSETS.bodeBebendo,
    ASSETS.bodeJanela,
    ASSETS.bodePorta,
    ASSETS.bodeServindo,
    ASSETS.bodeManipulando,
  ];
  for (const sprite of sprites) {
    assert.ok(sprite.endsWith('.webp'), `Expected WebP sprite, got ${sprite}`);
    const full = path.join(ROOT, 'public', sprite.replace(/^\//, ''));
    assert.ok(fs.existsSync(full), `Missing WebP sprite on disk: ${full}`);
  }
});

test('Etapa 9: Complete Portal I progression (011 -> 017 -> Ruptura I -> Desvelamento I) works end-to-end without expanding into Portal II', () => {
  for (const id of ['011', '012', '013', '014', '015', '016', '017', 'ruptura_1'] as const) {
    assert.equal(getEpisodeImplementationStatus(id), 'playable');
  }
  assert.equal(getEpisodeImplementationStatus('018'), 'reference_only');

  let w = createInitialWorldState();

  // 011 — O Animal Ferido (bowl + cloth, abrupt retreat without punishment, space -> sniffing -> drinks autonomously)
  w = prepareMorningVisitState(w, '011');
  w = advancePortal1LateMorning(w, '011', 'c011_olhar_tigela').world;
  w = placeWaterBowlIn011(w, { x: 66, y: 78 }).world;
  w = placeCleanClothIn011(w, { x: 54, y: 80 }).world;
  w = advancePortal1LateMorning(w, '011', 'c011_ir_espaco').world;
  w = approachAnimalAbruptlyIn011(w).world;
  assert.equal(w.encounter011.animalState, 'retreated');
  w = stepBackAndGiveSpaceIn011(w).world;
  assert.equal(w.encounter011.animalState, 'sniffing');
  w = advanceAnimalDrinkingIn011(w).world;
  assert.equal(w.encounter011.animalState, 'drinking');
  w = advancePortal1LateMorning(w, '011', 'c011_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('011'));

  // 012 — A Raiva que Guardava o Limite (salt line already traced + clean stop + steady flame)
  w = prepareMorningVisitState(w, '012');
  assert.equal(w.encounter012.saltSegmentsTraced, 4);
  w = advancePortal1LateMorning(w, '012', 'c012_examinar_sal').world;
  w = traceSaltSegmentIn012(w).world;
  assert.equal(w.encounter012.saltSegmentsTraced, 4);
  w = moveCupToSaltBoundaryIn012(w).world;
  assert.equal(w.encounter012.cupStoppedAtBoundary, true);
  assert.equal(w.encounter012.flameStabilized, true);
  w = advancePortal1LateMorning(w, '012', 'c012_ouvir_bode').world;
  w = advancePortal1LateMorning(w, '012', 'c012_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('012'));

  // 013 — O Primeiro Não (ongoing sugar action interrupted by brass bell -> "Hoje não")
  w = prepareMorningVisitState(w, '013');
  w = startSugarActionIn013(w).world;
  w = ringBrassBellIn013(w).world;
  assert.equal(w.encounter013.bellRung, true);
  w = advancePortal1LateMorning(w, '013', 'c013_escutar_porta').world;
  w = advancePortal1LateMorning(w, '013', 'c013_pousar_acucareiro').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('013'));

  // 015 — A Faca Limpa (cord tension -> clean cut on cord -> free movement -> knife put away)
  w = prepareMorningVisitState(w, '015');
  w = testCupCordTensionIn015(w).world;
  assert.equal(w.encounter015.pullTestedAgainstCord, true);
  w = cutCordWithCleanKnifeIn015(w, 'player', { x: 64, y: 50 }).world;
  assert.equal(w.encounter015.cordCut, true);
  w = moveCupFreelyAfterCutIn015(w).world;
  assert.equal(w.encounter015.cupMovedFreelyAfterCut, true);
  assert.equal(w.encounter015.bodeKnifeStage, 'cleaning');
  w = finishBodeKnifeCleanupIn015(w).world;
  assert.equal(w.encounter015.bodePutKnifeAway, true);
  w = advancePortal1LateMorning(w, '015', 'c015_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('015'));

  // 016 — A Luz que Desce (lantern lit -> door_threshold -> cellar_steps -> stone step -> beam on shelf item)
  w = prepareMorningVisitState(w, '016');
  w = lightLanternIn016(w).world;
  assert.equal(w.encounter016.lanternLit, true);
  w = setCellarDescentViewIn016(w, 'door_threshold').world;
  assert.equal(w.encounter016.descentView, 'door_threshold');
  w = moveLanternBeamIn016(w, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  assert.equal(w.encounter016.stepsIlluminated, true);
  w = setCellarDescentViewIn016(w, 'cellar_steps').world;
  assert.equal(w.encounter016.descentView, 'cellar_steps');
  const medoPos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  w = moveLanternBeamIn016(w, medoPos.x, medoPos.y).world;
  w = inspectCellarShelfItemIn016(w, 'frasco_medo').world;
  assert.equal(w.encounter016.shelfIlluminated, true);
  w = advancePortal1LateMorning(w, '016', 'c016_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('016'));

  // Before 017 completes, Ruptura I & Desvelamento I remain locked
  assert.equal(canEnterRuptura1Chamber(w), false);
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  // 017 — Antes da Ordem (free arrangement with zero score, marked cup rotation, immobile Cadeira Pequena)
  w = prepareMorningVisitState(w, '017');
  assert.equal(getPortal1LateMorningStep(w, '017').stepId, 'm017_chegada_fileira');
  w = advancePortal1LateMorning(w, '017', 'c017_aproximar_mesa').world;
  w = moveTableObjectIn017(w, 'faca_limpa', 62, 70).world;
  assert.equal(w.encounter017.reorganizedCount, 1);
  w = advancePortal1LateMorning(w, '017', 'c017_seguir_xicara_marcada').world;
  w = rotateMarkedCupIn017(w).world;
  w = inspectSmallChairIn017(w).world;
  assert.equal(w.encounter017.smallChairNoticedImmobile, true);
  w = advancePortal1LateMorning(w, '017', 'c017_ouvir_voz_porta').world;
  w = advancePortal1LateMorning(w, '017', 'c017_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('017'));

  // Ruptura I now unlocks; Desvelamento I still waits for Ruptura I explicit conclusion
  assert.equal(canEnterRuptura1Chamber(w), true);
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  // Complete Ruptura I through all non-premature stages -> Desvelamento I (I — O Exílio) unlocks ONLY on concluded
  w = prepareMorningVisitState(w, 'ruptura_1');
  assert.equal(w.perspective, 'limiar');
  assert.equal(w.dramaturgia.ruptura1Stage, 'covered');

  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_uncover');
  assert.equal(w.dramaturgia.ruptura1Stage, 'uncovered');
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_object', 'xicara_rachada');
  assert.equal(w.dramaturgia.ruptura1Stage, 'manifested');
  assert.equal(w.dramaturgia.completedEpisodes.includes('ruptura_1'), false);
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_seal');
  assert.equal(w.dramaturgia.ruptura1Stage, 'sealed');
  assert.equal(w.dramaturgia.completedEpisodes.includes('ruptura_1'), false);
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_conclude');
  assert.equal(w.dramaturgia.ruptura1Stage, 'concluded');
  assert.ok(w.dramaturgia.completedEpisodes.includes('ruptura_1'));
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), true);
  assert.equal(getAnatomiaUnveiling('nigredo_1_exilio')?.subtitle, 'Aquilo que a sombra aprisiona');
  assert.ok((getAnatomiaUnveiling('nigredo_1_exilio')?.manuscriptParagraphs?.length ?? 0) > 100);
  assert.equal(getAnatomiaUnveiling('nigredo_2_matriz')?.manuscriptParagraphs, null);

  // Save hydration backward compatibility for legacy saves without encounter011..017
  const legacyHydrated = hydrateWorldState({
    nightStage: 3,
  });
  assert.equal(legacyHydrated.encounter011.stepId, 'm011_chegada_marcas');
  assert.equal(legacyHydrated.encounter012.saltSegmentsTraced, 4);
  assert.equal(legacyHydrated.encounter017.stepId, 'm017_chegada_fileira');
  assert.equal(legacyHydrated.dramaturgia.ruptura1Stage, 'covered');
});

test('Fase 1 (011, 015, 016, 017): real physical validation refuses invalid drops, off-cord cuts, unlit lantern and dark shelf inspection', () => {
  // 011: invalid drop far from low door is refused; stepBackAndGiveSpaceIn011 NEVER auto-places bowl/cloth
  let w011 = prepareMorningVisitState(createInitialWorldState(), '011');
  assert.equal(isValidDoorZone011({ x: 85, y: 20 }), false);
  assert.equal(isValidDoorZone011({ x: 66, y: 78 }), true);
  const badBowl = placeWaterBowlIn011(w011, { x: 85, y: 20 });
  assert.equal(badBowl.world.encounter011.bowlPlacedNearDoor, false);
  const noAutoPlace = stepBackAndGiveSpaceIn011(badBowl.world);
  assert.equal(noAutoPlace.world.encounter011.bowlPlacedNearDoor, false);
  assert.equal(noAutoPlace.world.encounter011.clothPlacedBesideBowl, false);

  // Valid bowl drop, then cloth far from bowl refused, then valid cloth drop + door perspective toggle
  w011 = placeWaterBowlIn011(w011, { x: 66, y: 78 }).world;
  assert.equal(w011.encounter011.bowlPlacedNearDoor, true);
  assert.equal(isValidClothZone011({ x: 85, y: 20 }, w011.encounter011), false);
  const badCloth = placeCleanClothIn011(w011, { x: 85, y: 20 });
  assert.equal(badCloth.world.encounter011.clothPlacedBesideBowl, false);
  w011 = placeCleanClothIn011(w011, { x: 54, y: 80 }).world;
  assert.equal(w011.encounter011.clothPlacedBesideBowl, true);
  w011 = toggleDoorPerspectiveIn011(w011, true).world;
  assert.equal(w011.encounter011.doorPerspectiveActive, true);

  // 015: knife drop off cord is refused; knife on cord cuts cleanly
  let w015 = prepareMorningVisitState(createInitialWorldState(), '015');
  const cupPos015 = { x: w015.encounter015.cupX ?? 54, y: w015.encounter015.cupY ?? 58 };
  assert.equal(isKnifeOnCordZone015({ x: 10, y: 10 }, cupPos015), false);
  const offCord = cutCordWithCleanKnifeIn015(w015, 'player', { x: 10, y: 10 });
  assert.equal(offCord.world.encounter015.cordCut, false);
  const onCord = cutCordWithCleanKnifeIn015(w015, 'player', { x: 64, y: 50 });
  assert.equal(onCord.world.encounter015.cordCut, true);

  // 016: unlit lantern cannot descend or illuminate items; dark shelf item refuses inspection until illuminated
  let w016 = prepareMorningVisitState(createInitialWorldState(), '016');
  assert.equal(w016.encounter016.lanternLit, false);
  const unlitMove = moveLanternBeamIn016(w016, 28, 72);
  assert.equal(unlitMove.world.encounter016.stepsIlluminated, false);
  const unlitInspect = inspectCellarShelfItemIn016(w016, 'frasco_medo');
  assert.equal(unlitInspect.world.encounter016.inspectedShelfItems.length, 0);

  w016 = lightLanternIn016(w016).world;
  w016 = setCellarDescentViewIn016(w016, 'door_threshold').world;
  w016 = moveLanternBeamIn016(w016, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  w016 = setCellarDescentViewIn016(w016, 'cellar_steps').world;
  w016 = moveLanternBeamIn016(w016, 22, 74).world;
  assert.equal(isShelfItemIlluminated016(w016.encounter016, 'frasco_medo'), false);
  const darkInspect = inspectCellarShelfItemIn016(w016, 'frasco_medo');
  assert.equal(darkInspect.world.encounter016.inspectedShelfItems.length, 0);

  const medoPos = SHELF_ITEM_POSITIONS_016.frasco_medo;
  w016 = moveLanternBeamIn016(w016, medoPos.x, medoPos.y).world;
  assert.equal(isShelfItemIlluminated016(w016.encounter016, 'frasco_medo'), true);
  const litInspect = inspectCellarShelfItemIn016(w016, 'frasco_medo');
  assert.ok(litInspect.world.encounter016.inspectedShelfItems.includes('frasco_medo'));
});

test('Fase 2 & 6: kettle hot-water provenance, everyday cat separation, bespoke Nigredo assets, and per-track audio fallback', () => {
  // Kettle provenance: brewing workshop coffee with narrative_bode coffee MUST fail with kettle_not_water and preserve grounds
  let w = createInitialWorldState();
  w = {
    ...w,
    encounter001: { ...w.encounter001, coffeeServedInEncounter: true },
    tableObjects: {
      ...w.tableObjects,
      bule: { ...w.tableObjects.bule, fill: 0.9, heat: 0.9, kettleContent: { kind: 'narrative_bode' } },
      xicara: { ...w.tableObjects.xicara, fill: 0, heat: 0.2 },
    },
    currentDrink: null,
  };
  w = crankGrinderOnTable(w, 'turn').world;
  w = crankGrinderOnTable(w, 'turn').world;
  assert.equal(w.coffeeWorkshopTable?.groundCoffeeGrams, 8);

  const blockedWorkshop = pourKettleIntoWorkshopCup(w, 0.3);
  assert.equal(blockedWorkshop.transferred, 0);
  assert.equal(blockedWorkshop.stoppedReason, 'kettle_not_water');
  assert.equal(blockedWorkshop.world.coffeeWorkshopTable?.groundCoffeeGrams, 8);
  assert.equal(blockedWorkshop.world.tableObjects.xicara.fill, 0);

  // Free kettle tilt + pour in workshopBrewMode also refuses non-water kettle without consuming grounds
  let wFree = pickUpKettle(w).world;
  wFree = moveHeldKettle(wFree, wFree.tableObjects.xicara.x + 15, wFree.tableObjects.xicara.y - 10).world;
  const tiltRefused = tiltKettleForPour(wFree, true, { workshopBrewMode: true });
  assert.equal(tiltRefused.pouring, false);
  // Even if pouring phase were entered directly, stepFreeKettlePour independently blocks with kettle_not_water
  const forcedPourWorld = {
    ...wFree,
    kettleService: {
      ...wFree.kettleService!,
      phase: 'pouring' as const,
      overCup: true,
      pourMode: 'workshop_brew' as const,
    },
  };
  const blockedFree = stepFreeKettlePour(forcedPourWorld, 0.25, { workshopBrewMode: true });
  assert.equal(blockedFree.transferred, 0);
  assert.equal(blockedFree.stoppedReason, 'kettle_not_water');
  assert.equal(blockedFree.world.coffeeWorkshopTable?.groundCoffeeGrams, 8);

  // Refilling kettle with hot water explicitly enables manual brewing
  const waterWorld = fillKettleWithHotWaterOnTable(w).world;
  assert.equal(waterWorld.tableObjects.bule.kettleContent?.kind, 'water');
  const brewedOk = pourKettleIntoWorkshopCup(waterWorld, 0.3);
  assert.ok(brewedOk.transferred > 0);
  assert.equal(brewedOk.stoppedReason, 'none');
  assert.equal(brewedOk.world.coffeeWorkshopTable?.groundCoffeeGrams, 0);

  // Everyday black cat separation: absent on Cup 011 and Cup 016 cellar steps; present on ordinary cafe mornings
  const w004 = prepareMorningVisitState(createInitialWorldState(), '004');
  assert.equal(isBlackCatPresentInCafe(w004), true);
  const w011 = prepareMorningVisitState(createInitialWorldState(), '011');
  assert.equal(isBlackCatPresentInCafe(w011), false);
  let w016 = prepareMorningVisitState(createInitialWorldState(), '016');
  assert.equal(isBlackCatPresentInCafe(w016), true);
  w016 = lightLanternIn016(w016).world;
  w016 = setCellarDescentViewIn016(w016, 'door_threshold').world;
  w016 = moveLanternBeamIn016(w016, DOOR_THRESHOLD_STEP_TARGET_016.x, DOOR_THRESHOLD_STEP_TARGET_016.y).world;
  w016 = setCellarDescentViewIn016(w016, 'cellar_steps').world;
  assert.equal(isBlackCatPresentInCafe(w016), false);

  // Bespoke Portal I Nigredo WebP assets exist on disk
  for (const assetPath of [
    ASSETS.poraoDegraus016,
    ASSETS.portaBaixaAnimal011,
    ASSETS.espelhoPoraoR1,
    ASSETS.lamparina016,
    ASSETS.facaLimpa015,
    ASSETS.tigelaAgua011,
  ]) {
    const full = path.join(ROOT, 'public', assetPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(full), `Missing bespoke Nigredo asset on disk: ${full}`);
  }

  // Per-track audio fallback mix prevents track doubling when only partial assets load
  const rainStreetOnly = resolveAudioFallbackMix({
    env: 'street',
    musicalMood: 'convivencia',
    ruptureMusicLayer: 0,
    rainStreetLoaded: true,
    rainWindowLoaded: false,
    musicContemplativeLoaded: true,
    musicCellarLoaded: false,
  });
  assert.equal(rainStreetOnly.useProceduralRain, false);
  assert.equal(rainStreetOnly.useProceduralMusic, false);

  const cafeLoadedMusic = resolveAudioFallbackMix({
    env: 'table',
    musicalMood: 'convivencia',
    ruptureMusicLayer: 0,
    rainStreetLoaded: true,
    rainWindowLoaded: false,
    musicContemplativeLoaded: true,
    musicCellarLoaded: false,
  });
  assert.equal(cafeLoadedMusic.useProceduralRain, true);
  assert.equal(cafeLoadedMusic.useProceduralMusic, false);

  const cellarFallback = resolveAudioFallbackMix({
    env: 'cellar',
    musicalMood: 'aproximacao_porao',
    ruptureMusicLayer: 1,
    rainStreetLoaded: true,
    rainWindowLoaded: false,
    musicContemplativeLoaded: true,
    musicCellarLoaded: false,
  });
  assert.equal(cellarFallback.useProceduralRain, true);
  assert.equal(cellarFallback.useProceduralMusic, true);

  // Honest provenance: every provisional audio entry is marked procedural_provisional
  assert.ok(PROVISIONAL_AUDIO_ASSETS.length >= 6);
  for (const entry of PROVISIONAL_AUDIO_ASSETS) {
    assert.equal(entry.status, 'procedural_provisional');
  }
});

test('Fase 4 & 5: verbatim Portal I share card epigraphs, painted artwork mapping, and unified 001-017 visit sequence', () => {
  // Exact verbatim manuscript epigraphs for 011-017 and ruptura_1
  assert.equal(resolveAuthorialCardPhrase('011'), 'Nem todo rosnado é ameaça. Às vezes é dor sem idioma.');
  assert.equal(
    resolveAuthorialCardPhrase('012'),
    'A raiva que você enterra vira incêndio. A raiva que você escuta pode virar fronteira.'
  );
  assert.equal(
    resolveAuthorialCardPhrase('013'),
    'Um não dito a tempo salva o corpo de precisar gritar depois.'
  );
  assert.equal(
    resolveAuthorialCardPhrase('014'),
    'A ferida conta onde doeu. Não deixe que ela escolha seu nome inteiro.'
  );
  assert.equal(
    resolveAuthorialCardPhrase('015'),
    'A lâmina não é culpa da mão que ainda não aprendeu a usá-la.'
  );
  assert.equal(
    resolveAuthorialCardPhrase('016'),
    'A luz que só brilha no alto ainda tem medo do que precisa tocar.'
  );
  assert.equal(
    resolveAuthorialCardPhrase('017'),
    'Cuidado: depois de ver o escuro, muita gente chama de ordem a vontade de nunca mais sentir medo.'
  );
  assert.equal(
    resolveAuthorialCardPhrase('ruptura_1'),
    'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.'
  );

  // Every Portal I cup + ruptura_1 maps to an existing local painted artwork asset
  const portal1Ids = [
    '001', '002', '003', '004', '005', '006', '007', '008', '009', '010',
    '011', '012', '013', '014', '015', '016', '017', 'ruptura_1',
  ] as const;
  const w = createInitialWorldState();
  for (const epId of portal1Ids) {
    const art = resolveShareCardArtworkAsset(epId);
    assert.ok(art.startsWith('/assets/'), `Expected local artwork asset for ${epId}, got ${art}`);
    const full = path.join(ROOT, 'public', art.replace(/^\//, ''));
    assert.ok(fs.existsSync(full), `Missing share card artwork on disk for ${epId}: ${full}`);
    const payload = buildShareCardPayload(w, epId);
    assert.equal(payload.artworkSrc, art);
  }

  // Unified visit lifecycle spans 001..017 (17 mornings) and excludes 018+
  assert.equal(CONSOLIDATED_MORNING_SEQUENCE.length, 17);
  assert.equal(CONSOLIDATED_MORNING_SEQUENCE[0], '001');
  assert.equal(CONSOLIDATED_MORNING_SEQUENCE[16], '017');
  assert.equal(isConsolidatedMorningId('011'), true);
  assert.equal(isConsolidatedMorningId('017'), true);
  assert.equal(isConsolidatedMorningId('018'), false);
  assert.equal(requiresVisitDepartureCycle('017'), true);
  assert.equal(requiresVisitDepartureCycle('018'), false);
});
