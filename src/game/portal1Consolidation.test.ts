import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { isAnatomiaUnveilingUnlocked } from './anatomiaInvisivel';
import { ASSETS } from './assets';
import { cafeAudio, RECORDED_AUDIO_ASSETS } from './audio';
import { applyEpisodeAction, getEpisodeImplementationStatus } from './dramaturgia';
import {
  advanceEncounter001,
  completeSteamStaircaseFormationInEncounter001,
  enterCafeIntoEncounter001,
  getEncounter001Step,
  moveCupInEncounter001,
  touchCupInEncounter001,
} from './encounter001';
import { resolveSynchronizedBodePose } from './livingWorld';
import { getCafeAuthorialTraces, getRecognizableRuptura1Traces } from './materialObjects';
import { getEncounter002Step } from './mornings';
import {
  advancePortal1LateMorning,
  approachAnimalAbruptlyIn011,
  cutCordWithCleanKnifeIn015,
  getPortal1LateMorningStep,
  inspectCellarShelfItemIn016,
  inspectSmallChairIn017,
  lightLanternIn016,
  moveCupFreelyAfterCutIn015,
  moveCupToSaltBoundaryIn012,
  moveLanternBeamIn016,
  moveTableObjectIn017,
  placeCleanClothIn011,
  placeWaterBowlIn011,
  ringBrassBellIn013,
  rotateMarkedCupIn017,
  startSugarActionIn013,
  stepBackAndGiveSpaceIn011,
  testCupCordTensionIn015,
  traceSaltSegmentIn012,
} from './morningsPortal1Late';
import { canEnterRuptura1Chamber, prepareMorningVisitState } from './scenes';
import { DEFAULT_GLOBAL_SETTINGS } from './settings';
import {
  buildShareCardPayload,
  listAvailablePersonalDrawingsForCard,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
} from './shareCard';
import { createInitialWorldState, hydrateWorldState } from './storage';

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

  // 011 — O Animal Ferido (bowl + cloth, abrupt retreat without punishment, space -> drinks autonomously)
  w = prepareMorningVisitState(w, '011');
  w = advancePortal1LateMorning(w, '011', 'c011_olhar_tigela').world;
  w = placeWaterBowlIn011(w).world;
  w = placeCleanClothIn011(w).world;
  w = advancePortal1LateMorning(w, '011', 'c011_ir_espaco').world;
  w = approachAnimalAbruptlyIn011(w).world;
  assert.equal(w.encounter011.animalState, 'retreated');
  w = stepBackAndGiveSpaceIn011(w).world;
  assert.equal(w.encounter011.animalState, 'drinking');
  w = advancePortal1LateMorning(w, '011', 'c011_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('011'));

  // 012 — A Raiva que Guardava o Limite (salt boundary + clean stop + steady flame)
  w = prepareMorningVisitState(w, '012');
  w = advancePortal1LateMorning(w, '012', 'c012_examinar_sal').world;
  for (let i = 0; i < 4; i += 1) {
    w = traceSaltSegmentIn012(w).world;
  }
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

  // 015 — A Faca Limpa (cord tension -> clean cut -> free movement -> knife put away)
  w = prepareMorningVisitState(w, '015');
  w = testCupCordTensionIn015(w).world;
  assert.equal(w.encounter015.pullTestedAgainstCord, true);
  w = cutCordWithCleanKnifeIn015(w, 'player').world;
  assert.equal(w.encounter015.cordCut, true);
  w = moveCupFreelyAfterCutIn015(w).world;
  assert.equal(w.encounter015.cupMovedFreelyAfterCut, true);
  assert.equal(w.encounter015.bodePutKnifeAway, true);
  w = advancePortal1LateMorning(w, '015', 'c015_concluir').world;
  assert.ok(w.dramaturgia.completedEpisodes.includes('015'));

  // 016 — A Luz que Desce (lantern lit -> stone step -> cellar shelf items)
  w = prepareMorningVisitState(w, '016');
  w = lightLanternIn016(w).world;
  assert.equal(w.encounter016.lanternLit, true);
  w = moveLanternBeamIn016(w, 24, 52).world;
  assert.equal(w.encounter016.stepsIlluminated, true);
  w = moveLanternBeamIn016(w, 72, 46).world;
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

  // Ruptura I now unlocks; Desvelamento I still waits for Ruptura I completion
  assert.equal(canEnterRuptura1Chamber(w), true);
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), false);

  // Complete Ruptura I -> Desvelamento I (I — O Exílio) unlocks cleanly
  w = prepareMorningVisitState(w, 'ruptura_1');
  assert.equal(w.perspective, 'limiar');
  w = {
    ...w,
    limiarMirrorAwakened: true,
    dramaturgia: { ...w.dramaturgia, ruptura1Uncovered: true },
  };
  w = applyEpisodeAction(w, 'ruptura_1', 'ruptura1_object', 'xicara_marcada');
  assert.ok(w.dramaturgia.completedEpisodes.includes('ruptura_1'));
  assert.equal(isAnatomiaUnveilingUnlocked(w, 'nigredo_1_exilio'), true);

  // Save hydration backward compatibility for legacy saves without encounter011..017
  const legacyHydrated = hydrateWorldState({
    nightStage: 3,
  });
  assert.equal(legacyHydrated.encounter011.stepId, 'm011_chegada_marcas');
  assert.equal(legacyHydrated.encounter017.stepId, 'm017_chegada_fileira');
});
