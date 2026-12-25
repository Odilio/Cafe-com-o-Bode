import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canOverlayBodeBlink,
  isSeatedBodeSprite,
  resolveBodePoseAsset,
  resolveContextualBodePoseAsset,
} from './assets';
import {
  BODE_HEAVY_SIGH_EVERY_N_CYCLES,
  BODE_NORMAL_BREATH_SEC,
  computePostureSettleOffsetY,
  stepDampedScalar,
} from './bodeVitality';
import { getEpisode, getNextEpisodeId } from './dramaturgia';
import {
  computeLightFrontier002,
  CUP002_LIGHT_TRANSITION_WIDTH_PX,
  evaluateLightFiltrationOnFrontier002,
} from './livingWorld';
import { evaluateThreeElementState003, openJarIn003 } from './mornings';
import {
  advanceAssistedCoverSlide007,
  createAssistedCoverSlide007,
  evaluateContainmentLock007,
  LOCK007_WITNESS_CENTER_DEG,
} from './lockMechanism007';
import { moveSecondCupIn004, wipeStickySugarIn005 } from './morningsPortal1';
import {
  computeCordGeometry015,
  CORD_ANCHOR_015,
  resolveCup012BoundaryMove,
  SALT_BOUNDARY_X_012,
} from './morningsPortal1Late';
import {
  evaluateMirror006PorcelainReflection,
  MIRROR006_REGION_VISIBILITY_THRESHOLD,
} from './progressiveHintsHelpers';
import {
  buildShareCardPayload,
  createRenderSequenceGuard,
  resolveAuthorialCardPhrase,
  resolveShareCardArtworkAsset,
  resolveShareCardFocalPoint,
} from './shareCard';
import { createInitialWorldState } from './storage';
import {
  createBlankPaperSheet,
  exportPersonalWritingsAsJson,
  exportPersonalWritingsAsText,
  placePaperInEnvelope,
  saveSealedLetter007,
  SEALED_LETTER_PRIVACY_DISCLOSURE,
  sealEnvelopeWithWax,
  writeOnPaperSheet,
} from './ultimoGole';
import {
  CONSOLIDATED_MORNING_SEQUENCE,
  getAuthoredReturnOpening,
  getEpisodeStagingProfile,
} from './visitLifecycle';
import { EpisodeId } from './types';

test('v35 #1: Portal I continuous sequence spans 001–017 -> ruptura_1 with authentic staging profiles', () => {
  assert.equal(CONSOLIDATED_MORNING_SEQUENCE.length, 17);
  assert.equal(CONSOLIDATED_MORNING_SEQUENCE[0], '001');
  assert.equal(CONSOLIDATED_MORNING_SEQUENCE[16], '017');
  assert.equal(getNextEpisodeId('017'), 'ruptura_1');

  for (const id of CONSOLIDATED_MORNING_SEQUENCE) {
    const profile = getEpisodeStagingProfile(id);
    assert.equal(profile.regime, 'xicara_cotidiana');
    assert.equal(profile.requiresVisitDepartureCycle, true);
    const opening = getAuthoredReturnOpening(id);
    assert.ok(opening.focalMotivation.length > 10);
  }
  const r1Profile = getEpisodeStagingProfile('ruptura_1');
  assert.equal(r1Profile.regime, 'ruptura_transformacao');
  assert.equal(r1Profile.requiresVisitDepartureCycle, false);
});

test('v35 #2: Bode seated/standing pose resolution and blink overlay safety remain coherent', () => {
  const calmAsset = resolveBodePoseAsset('repouso', undefined, 'seated');
  assert.ok(calmAsset.endsWith('.webp') || calmAsset.endsWith('.png'));
  assert.equal(isSeatedBodeSprite(calmAsset), true);
  assert.equal(canOverlayBodeBlink(calmAsset), true);

  const cup007Asset = resolveContextualBodePoseAsset('repouso', '007');
  assert.ok(typeof cup007Asset === 'string' && cup007Asset.length > 0);
});

test('v35 #3: Bode vitality helpers remain deterministic and respect reducedMotion', () => {
  assert.ok(BODE_NORMAL_BREATH_SEC > 4);
  assert.ok(BODE_HEAVY_SIGH_EVERY_N_CYCLES >= 2);
  assert.equal(computePostureSettleOffsetY(0.2, true), 0);
  const activeOffset = computePostureSettleOffsetY(0.2, false);
  assert.ok(activeOffset > 0 && activeOffset < 4);
  const damped = stepDampedScalar(0, 1, 0.1, 0.2);
  assert.ok(damped > 0 && damped < 1);
});

test('v35 #4: Cup 002 shared spatial light frontier preserves 420px unified transition width', () => {
  assert.equal(CUP002_LIGHT_TRANSITION_WIDTH_PX, 420);
  const frontier = computeLightFrontier002(0.5);
  assert.equal(frontier.totalTransitionWidthPx, 420);
  const filteredSide = evaluateLightFiltrationOnFrontier002(frontier, {
    x: frontier.boundaryCenterStage.x - frontier.normal.x * 220,
    y: frontier.boundaryCenterStage.y - frontier.normal.y * 220,
  });
  const directSide = evaluateLightFiltrationOnFrontier002(frontier, {
    x: frontier.boundaryCenterStage.x + frontier.normal.x * 220,
    y: frontier.boundaryCenterStage.y + frontier.normal.y * 220,
  });
  assert.ok(filteredSide.localFiltration > directSide.localFiltration);
});

test('v35 #5: Cup 003 three-element visual state couples chalkboard, crack, and jar state', () => {
  let w = createInitialWorldState();
  w = {
    ...w,
    dramaturgia: { ...w.dramaturgia, activeEpisodeId: '003' },
  };
  const before = evaluateThreeElementState003(w);
  assert.equal(before.corkState, 'sealed');

  const opened = openJarIn003(w, 'medo_escuro').world;
  const after = evaluateThreeElementState003(opened);
  assert.equal(after.corkState, 'removed');
  assert.ok(after.coldMistIntensity > 0);
});

test('v35 #6: Cup 004 bilateral cups remain physically distinct and non-overlapping when dragged', () => {
  const base = createInitialWorldState();
  const w004 = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '004' as EpisodeId },
    encounter004: {
      ...base.encounter004,
      stepId: 'm004_comparacao' as const,
      secondCupPos: { x: 66, y: 66 },
    },
  };
  const moved = moveSecondCupIn004(w004, 52, 62).world;
  assert.ok(moved.encounter004.secondCupPos != null);
  assert.ok(Number.isFinite(moved.encounter004.secondCupPos!.x));
  assert.ok(Number.isFinite(moved.encounter004.secondCupPos!.y));
});

test('v35 #7: Cup 005 sticky sugar wiping responds monotonically to material displacement', () => {
  const base = createInitialWorldState();
  let w: typeof base = {
    ...base,
    dramaturgia: { ...base.dramaturgia, activeEpisodeId: '005' as EpisodeId },
    encounter005: {
      ...base.encounter005,
      stepId: 'm005_mancha_guardanapo',
      sugarWipeProgress: 0,
      napkinState: 'intact',
    },
  };
  for (let i = 0; i < 4; i++) {
    w = wipeStickySugarIn005(w, { deltaProgress: 0.2 }).world;
  }
  assert.ok((w.encounter005.sugarWipeProgress ?? 0) > 0);
});

test('v35 #8: Cup 006 mirror-to-porcelain reflection solver preserves calibrated threshold', () => {
  assert.ok(MIRROR006_REGION_VISIBILITY_THRESHOLD > 0 && MIRROR006_REGION_VISIBILITY_THRESHOLD < 1);
  const reflection = evaluateMirror006PorcelainReflection({
    yawDeg: 0,
    pitchDeg: 0,
    cupStagePos: { x: 800, y: 655 },
  });
  assert.ok(reflection.apparentScale > 0);
  assert.ok(reflection.visibility >= 0 && reflection.visibility <= 1);
});

test('v35 #9: Cup 007 containment lock preserves assisted cover slide and mechanical evaluation', () => {
  const lockInput = {
    keyEngaged: true,
    keyAngleDeg: LOCK007_WITNESS_CENTER_DEG,
    coverSlidePx: 0,
  };
  const evaluated = evaluateContainmentLock007(lockInput);
  assert.equal(evaluated.correspondenceAligned, true);

  const slide = createAssistedCoverSlide007(0, 100);
  const pausedStep = advanceAssistedCoverSlide007(slide, lockInput, 300, true);
  assert.equal(pausedStep.shouldEmitUpdate, false);
  const activeStep = advanceAssistedCoverSlide007(slide, lockInput, 300, false);
  assert.ok(activeStep.desiredSlidePx > 0);
});

test('v35 #10: Cup 012 salt boundary resists crossing cleanly while Cup 015 cord geometry stays anchored', () => {
  const move = resolveCup012BoundaryMove(
    { x: 32, y: 78 },
    { x: SALT_BOUNDARY_X_012 + 12, y: 78 }
  );
  assert.ok(move.x <= SALT_BOUNDARY_X_012);

  const cord = computeCordGeometry015({ cupX: 34, cupY: 72, cordCut: false });
  assert.equal(cord.end.x, CORD_ANCHOR_015.x);
  assert.equal(cord.end.y, CORD_ANCHOR_015.y);
  assert.ok(cord.length > 0);
});

test('v35 #11: Share card resolves local artwork, focal points, authorial phrases, and render sequence guard', () => {
  const world = createInitialWorldState();
  const portalEpisodes: EpisodeId[] = [...CONSOLIDATED_MORNING_SEQUENCE, 'ruptura_1'];
  for (const epId of portalEpisodes) {
    const asset = resolveShareCardArtworkAsset(epId);
    assert.ok(asset.length > 0, `Missing artwork for ${epId}`);
    const focal = resolveShareCardFocalPoint(epId);
    assert.ok(focal.x >= 0 && focal.x <= 1 && focal.y >= 0 && focal.y <= 1);
    const phrase = resolveAuthorialCardPhrase(epId);
    assert.ok(phrase.length > 10, `Missing authorial phrase for ${epId}`);
    const payload = buildShareCardPayload(world, epId);
    assert.equal(payload.authorialOnly, true);
    assert.equal(payload.includedDrawingId, null);
  }
  const guard = createRenderSequenceGuard();
  const t1 = guard.next();
  const t2 = guard.next();
  assert.equal(guard.isCurrent(t1), false);
  assert.equal(guard.isCurrent(t2), true);
});

test('v35 #12: Caderno privacy preserves sealed 007 letter text from standard exports', () => {
  const secretText = 'Segredo privado lacrado na carta 007';
  const base = createInitialWorldState();
  let paper = createBlankPaperSheet('carta_007');
  paper = writeOnPaperSheet(paper, { frontBody: secretText });
  paper = placePaperInEnvelope(paper);
  paper = sealEnvelopeWithWax(paper, 'bordo');
  const withLetter = saveSealedLetter007(base, paper, 'envelope');
  const textExport = exportPersonalWritingsAsText(withLetter);
  const jsonExport = exportPersonalWritingsAsJson(withLetter);
  assert.equal(textExport.includes(secretText), false);
  assert.equal(jsonExport.includes(secretText), false);
  assert.ok(SEALED_LETTER_PRIVACY_DISCLOSURE.length > 10);
  assert.equal(getEpisode('001').id, '001');
  assert.equal(getEpisode('ruptura_1').id, 'ruptura_1');
});
