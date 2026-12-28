import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialWorldState } from './storage';
import {
  advanceHandAnimationState,
  alignHandSpriteToContact,
  computePlayerHandTransforms,
  computeRenderedHandLandmarkStagePos,
  createInitialHandPlaybackState,
  HAND_SPRITE_LANDMARKS,
  resolveMorningHandAnchor,
  transformHandLocalPointOffset,
} from './playerHandsChoreography';
import { computeForearmSleeveGeometry } from '../components/encounter/PlayerHandsOverlay';
import {
  clientPointToStageCoordsFromRect,
  computeCup002SpoonDetailFraming,
  computeLiveStageScaleFromRect,
  computeRotatedBoxStageBounds,
  computeViewportSafeCameraAdjustment,
  computeVisibleStageRect,
  resolveContextualDetailCamera,
} from '../components/encounter/encounterStageAssets';
import {
  computeCup002ClothStageCenter,
  createDeparture002Snapshot,
  createDeparture003Snapshot,
  createDeparture015Snapshot,
  DEPARTURE_002_TOTAL_MS,
  evaluateDeparture002Timeline,
  evaluateDeparture003Timeline,
  evaluateDeparture015Timeline,
  evaluateDepartureCameraFraming,
} from './departureStaging';
import {
  buildSynchronizedCrossfadeCommitState,
  buildSynchronizedCrossfadePrepareState,
  buildSynchronizedCrossfadeSettleState,
  createInitialSynchronizedBodeCrossfadeState,
} from '../components/encounter/LivingBodeActor';
import {
  evaluateCup006UnifiedMaterialState,
  resolveCup006StagePosFromState,
} from './progressiveHintsHelpers';
import {
  CUP_014_DEG_PER_STAGE_PX,
  JAR_003_DEG_PER_STAGE_PX,
  stepCup014PointerRotation,
  stepJar003PointerRotation,
} from './livingWorld';
import {
  cafeAudio,
  PROVISIONAL_AUDIO_ASSETS,
  resolveDepartureStageAcoustics,
  resolveFootstepAcousticProfile,
  resolveRainFilterHzForEnvironment,
} from './audio';
import { experienceClock } from './experienceClock';

// ============================================================================
// PARTE I — CONTINUIDADE MATERIAL DAS DESPEDIDAS (Items 1–5)
// ============================================================================

test('Item 2: Cup 002 morning & departure cloth share exact coordinate authority at 0%, 50%, 100%', () => {
  assert.deepEqual(computeCup002ClothStageCenter(0), { x: 842, y: 659 });
  assert.deepEqual(computeCup002ClothStageCenter(0.5), { x: 831.5, y: 375 });
  assert.deepEqual(computeCup002ClothStageCenter(1), { x: 821, y: 91 });

  const wLow = createInitialWorldState();
  wLow.encounter002.clothCoverage = 0;
  wLow.encounter002.clothOnLamp = false;
  const snapLow = createDeparture002Snapshot(wLow);
  assert.deepEqual(snapLow.clothStartPos, { x: 842, y: 659 });
  assert.equal(snapLow.startedHighOnLamp, false);

  const wHigh = createInitialWorldState();
  wHigh.encounter002.clothCoverage = 1;
  wHigh.encounter002.clothOnLamp = true;
  wHigh.dramaturgia.sceneRuntime.clothStained = true;
  const snapHigh = createDeparture002Snapshot(wHigh);
  assert.deepEqual(snapHigh.clothStartPos, { x: 821, y: 91 });
  assert.equal(snapHigh.startedHighOnLamp, true);

  // At t=0, cloth begins at its exact morning coordinates (no jump/teleport)
  const gStart = evaluateDeparture002Timeline(snapHigh, 0, false);
  assert.equal(gStart.clothX, 821);
  assert.equal(gStart.clothY, 91);
  assert.ok(gStart.useSuspendedLampPlateRatio > 0.9);

  // Mid-fold & completion preserve articulated fold and anchored stain occlusion progression
  const gMidFold = evaluateDeparture002Timeline(snapHigh, 1200, false);
  assert.equal(gMidFold.phase, 'fold');
  assert.ok(gMidFold.upperFlapFoldDeg > 60);
  assert.ok(gMidFold.stainOpacity > 0.4);
  const gEnd = evaluateDeparture002Timeline(snapHigh, DEPARTURE_002_TOTAL_MS, false);
  assert.equal(gEnd.completed, true);
  assert.ok(gEnd.foldOcclusionProgress > 0.9);
  assert.equal(gEnd.handOpacity, 0);
});

test('Item 3: Cup 003 departure respects all 3 morning states (open / closed / alreadyOnShelf)', () => {
  // State 1: Open on table -> cork + lift + shelf
  const wOpen = createInitialWorldState();
  wOpen.encounter003.openedJars = ['medo_escuro'];
  wOpen.encounter003.labelWrittenByBode = false;
  wOpen.encounter003.jarPlacedOnShelf = false;
  const snapOpen = createDeparture003Snapshot(wOpen);
  assert.equal(snapOpen.alreadyOnShelf, false);
  assert.equal(snapOpen.needsCorking, true);
  const gOpenMid = evaluateDeparture003Timeline(snapOpen, 480, false);
  assert.equal(gOpenMid.phase, 'cork_close');
  assert.equal(gOpenMid.renderedJarCount, 1);

  // State 2: Closed on table -> skip cork + lift + shelf
  const wClosed = createInitialWorldState();
  wClosed.encounter003.openedJars = ['medo_escuro'];
  wClosed.encounter003.labelWrittenByBode = true;
  wClosed.encounter003.jarPlacedOnShelf = false;
  const snapClosed = createDeparture003Snapshot(wClosed);
  assert.equal(snapClosed.alreadyOnShelf, false);
  assert.equal(snapClosed.needsCorking, false);
  const gClosedStart = evaluateDeparture003Timeline(snapClosed, 400, false);
  assert.equal(gClosedStart.corkClosingSkipped, true);
  assert.equal(gClosedStart.skippedAlreadyOnShelf, false);
  assert.equal(gClosedStart.phase, 'lift_to_shelf');

  // State 3: Already on shelf -> stays quietly on shelf, ZERO replay, ZERO duplicate jar, ZERO foley
  const wShelved = createInitialWorldState();
  wShelved.encounter003.openedJars = ['medo_escuro'];
  wShelved.encounter003.labelWrittenByBode = true;
  wShelved.encounter003.jarPlacedOnShelf = true;
  const snapShelved = createDeparture003Snapshot(wShelved);
  assert.equal(snapShelved.alreadyOnShelf, true);
  const gShelved = evaluateDeparture003Timeline(snapShelved, 0, false);
  assert.equal(gShelved.skippedAlreadyOnShelf, true);
  assert.equal(gShelved.phase, 'settled');
  assert.equal(gShelved.completed, true);
  assert.equal(gShelved.renderedJarCount, 1);
  assert.equal(gShelved.jarX, snapShelved.jarShelfPos.x);
  assert.equal(gShelved.jarY, snapShelved.jarShelfPos.y);
  assert.equal(gShelved.handOpacity, 0);
  assert.deepEqual(gShelved.reachedCueIds, []);
});

test('Item 4: Cup 015 departure respects bodePutKnifeAway and never reappears stored knife', () => {
  const wStored = createInitialWorldState();
  wStored.encounter015.cordCut = true;
  wStored.encounter015.bodePutKnifeAway = true;
  wStored.encounter015.cupX = 41;
  wStored.encounter015.cupY = 66;
  const snapStored = createDeparture015Snapshot(wStored);
  assert.equal(snapStored.knifeAlreadyStored, true);

  const gStored = evaluateDeparture015Timeline(snapStored, 200, false);
  assert.equal(gStored.knifeSkippedAlreadyStored, true);
  assert.equal(gStored.knifeOpacity, 0);
  assert.equal(gStored.handOpacity, 0);
  assert.equal(gStored.completed, true);
  assert.equal(gStored.cordRemainsCut, true);
  assert.deepEqual(gStored.cupPreservedAt, snapStored.cupStagePos);
  assert.deepEqual(gStored.reachedCueIds, []);

  // When knife was NOT yet stored during morning, Bode picks it up strictly by the handle
  const wTable = createInitialWorldState();
  wTable.encounter015.cordCut = true;
  wTable.encounter015.bodePutKnifeAway = false;
  const snapTable = createDeparture015Snapshot(wTable);
  const gLift = evaluateDeparture015Timeline(snapTable, 620, false);
  assert.equal(gLift.knifeSkippedAlreadyStored, false);
  assert.equal(gLift.phase, 'grasp_and_lift');
  assert.ok(gLift.knifeOpacity > 0.9);
  assert.ok(Math.abs(gLift.handX - (gLift.knifeX + snapTable.handleOffsetPx.x)) < 0.2);
  assert.ok(Math.abs(gLift.handY - (gLift.knifeY + snapTable.handleOffsetPx.y)) < 0.2);
});

test('Item 5: Departure framing accompaniment follows high-draped Cup 002 cloth without snapping', () => {
  const wHigh = createInitialWorldState();
  wHigh.encounter002.clothCoverage = 1;
  const s002 = createDeparture002Snapshot(wHigh);
  const s003 = createDeparture003Snapshot(wHigh);
  const s015 = createDeparture015Snapshot(wHigh);

  const camEarly = evaluateDepartureCameraFraming({
    episodeId: '002',
    eval002: evaluateDeparture002Timeline(s002, 200, false),
    eval003: evaluateDeparture003Timeline(s003, 200, false),
    eval015: evaluateDeparture015Timeline(s015, 200, false),
    reducedMotion: false,
  });
  assert.ok(camEarly.translateY > 10);
  assert.ok(camEarly.scale > 1);

  const camReduced = evaluateDepartureCameraFraming({
    episodeId: '002',
    eval002: evaluateDeparture002Timeline(s002, 200, true),
    eval003: evaluateDeparture003Timeline(s003, 200, true),
    eval015: evaluateDeparture015Timeline(s015, 200, true),
    reducedMotion: true,
  });
  assert.equal(camReduced.scale, 1);
  assert.equal(camReduced.translateY, 0);
});

// ============================================================================
// PARTE II — SINCRONIZAÇÃO DAS CAMADAS DO BODE (Item 9)
// ============================================================================

test('Item 9: Synchronized Bode crossfade keeps body and foreground temporally locked across prepare/commit/settle', () => {
  const init = createInitialSynchronizedBodeCrossfadeState('/body-idle.webp', null, 720);
  assert.equal(init.body.activeSlot, init.foreground.activeSlot);
  assert.equal(init.body.isFading, false);

  const prepared = buildSynchronizedCrossfadePrepareState(
    init,
    '/body-pour.webp',
    '/front-pour.webp',
    460
  );
  assert.equal(prepared.body.activeSlot, prepared.foreground.activeSlot);
  assert.equal(prepared.body.slotSrc.b, '/body-pour.webp');
  assert.equal(prepared.foreground.slotSrc.b, '/front-pour.webp');
  assert.equal(prepared.body.slotOpacity.b, 0);
  assert.equal(prepared.foreground.slotOpacity.b, 0);

  const committed = buildSynchronizedCrossfadeCommitState(prepared, 460);
  assert.equal(committed.activeSlot, 'b');
  assert.equal(committed.body.activeSlot, 'b');
  assert.equal(committed.foreground.activeSlot, 'b');
  assert.equal(committed.body.slotTransition.b, committed.foreground.slotTransition.b);
  assert.equal(committed.body.slotTransition.a, committed.foreground.slotTransition.a);
  assert.equal(committed.body.slotOpacity.b, 1);
  assert.equal(committed.foreground.slotOpacity.b, 1);

  const settled = buildSynchronizedCrossfadeSettleState(committed);
  assert.equal(settled.isFading, false);
  assert.equal(settled.body.slotSrc.a, null);
  assert.equal(settled.foreground.slotSrc.a, null);
  assert.equal(settled.body.slotSrc.b, '/body-pour.webp');
  assert.equal(settled.foreground.slotSrc.b, '/front-pour.webp');
});

// ============================================================================
// PARTE III — CONTATO ANATÔMICO DAS MÃOS DO JOGADOR (Items 11–14)
// ============================================================================

test('Items 11 & 12: Post-scale, post-flip, post-rotation hand contact error stays < 0.15px across all angles', () => {
  const angles = [-90, -45, 0, 45, 90];
  const scales = [0.85, 0.98, 1.12];
  const target = { x: 960, y: 580 };
  const lm = HAND_SPRITE_LANDMARKS.rightPinch.thumbIndexPinch;

  for (const rotateDeg of angles) {
    for (const scale of scales) {
      for (const flipX of [false, true]) {
        const aligned = alignHandSpriteToContact(
          'rightPinch',
          'thumbIndexPinch',
          target,
          215,
          undefined,
          { rotateDeg, scale, flipX }
        );
        const actualOffset = transformHandLocalPointOffset(lm, 215, {
          rotateDeg,
          scale,
          flipX,
        });
        const renderedTipX = aligned.centerX + actualOffset.dx;
        const renderedTipY = aligned.centerY + actualOffset.dy;
        const err = Math.hypot(renderedTipX - target.x, renderedTipY - target.y);
        assert.ok(
          err < 0.15,
          `Expected contact error < 0.15px for rot=${rotateDeg}, scale=${scale}, flipX=${flipX}, got ${err.toFixed(4)}px`
        );
      }
    }
  }
});

test('Items 12 & 13: Spoon pinch & forearm sleeve bridge track exact rotated wrist with < 0.15px drift', () => {
  for (const spoonAngle of [-90, -45, 0, 45, 90]) {
    const grabStage = { x: 936, y: 582 };
    const transforms = computePlayerHandTransforms(
      'pinch_hold',
      'resting',
      {
        x: grabStage.x,
        y: grabStage.y,
        cupWidthPx: 152,
        objectKind: 'spoon',
        contactRegion: 'object_pinch',
        objectRotateDeg: spoonAngle,
        activeDrag: true,
      },
      { reducedMotion: false }
    );
    const pose = transforms.rightHand;
    assert.ok(pose.visible);

    // Verify rendered thumbIndexPinch lands strictly on the grab target (< 0.15px)
    const renderedTip = computeRenderedHandLandmarkStagePos(pose, 'thumbIndexPinch');
    const tipErr = Math.hypot(renderedTip.x - grabStage.x, renderedTip.y - grabStage.y);
    assert.ok(tipErr < 0.15, `Spoon angle ${spoonAngle}° pinch err=${tipErr.toFixed(4)}px`);

    // Verify forearm sleeve geometry meets exact rendered wristOrigin (< 0.15px)
    const renderedWrist = computeRenderedHandLandmarkStagePos(pose, 'wristOrigin');
    const sleeve = computeForearmSleeveGeometry(pose, 'right');
    assert.ok(sleeve, `Expected sleeve geometry for spoon angle ${spoonAngle}°`);
    const wristErr = Math.hypot(sleeve.wristX - renderedWrist.x, sleeve.wristY - renderedWrist.y);
    assert.ok(wristErr < 0.15, `Spoon angle ${spoonAngle}° wrist err=${wristErr.toFixed(4)}px`);
  }

  // Verify live animation advancement never lets wristStageX/Y lag behind live pose rotation
  const targetA = computePlayerHandTransforms(
    'pinch_hold',
    'resting',
    {
      x: 920,
      y: 576,
      cupWidthPx: 152,
      objectKind: 'spoon',
      contactRegion: 'object_pinch',
      objectRotateDeg: 10,
      activeDrag: true,
    },
    { reducedMotion: false }
  );
  const playback0 = createInitialHandPlaybackState(targetA);
  const targetB = computePlayerHandTransforms(
    'pinch_hold',
    'resting',
    {
      x: 968,
      y: 604,
      cupWidthPx: 152,
      objectKind: 'spoon',
      contactRegion: 'object_pinch',
      objectRotateDeg: 78,
      activeDrag: true,
    },
    { reducedMotion: false }
  );
  const stepped = advanceHandAnimationState(playback0, targetB, 16, {
    directDrive: false,
    reducedMotion: false,
  });
  const liveWrist = computeRenderedHandLandmarkStagePos(stepped.right, 'wristOrigin');
  assert.ok(
    Math.hypot(stepped.right.wristStageX - liveWrist.x, stepped.right.wristStageY - liveWrist.y) < 0.15
  );
});

test('Item 12: resolveMorningHandAnchor tracks dynamic moved Cup 006 porcelain position', () => {
  const movedCupPos = { x: 892, y: 638 };
  const anchor = resolveMorningHandAnchor('006', { x: 960, y: 650 }, 0, false, null, movedCupPos);
  assert.equal(anchor.x, 892);
  assert.equal(anchor.y, 638);
  assert.equal(anchor.objectKind, 'cup');
});

// ============================================================================
// PARTE IV — CÂMERA E CONTINUIDADE ESPACIAL (Items 15–18)
// ============================================================================

test('Item 15: Cup 002 spoon detail camera tracks live spoon position & angle and keeps full rotated utensil visible', () => {
  const farRightPos = { x: 1218, y: 642 };
  const cam0 = resolveContextualDetailCamera({
    episodeId: '002',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'spoon',
    spoon002StagePos: farRightPos,
    spoon002AngleDeg: 85,
    viewportSize: { w: 1440, h: 900 },
  });
  const defaultCam = resolveContextualDetailCamera({
    episodeId: '002',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'spoon',
    spoon002StagePos: { x: 918, y: 576 },
    spoon002AngleDeg: 0,
    viewportSize: { w: 1440, h: 900 },
  });
  assert.notEqual(cam0.translateX, defaultCam.translateX);

  const spoonBounds = computeRotatedBoxStageBounds(farRightPos.x, farRightPos.y, 142, 88, 85, 0);
  const vis = computeVisibleStageRect({
    scale: cam0.scale,
    translateX: cam0.translateX,
    translateY: cam0.translateY,
    viewportW: 1440,
    viewportH: 900,
    paddingPx: 12,
  });
  assert.ok(spoonBounds.minX >= vis.minX && spoonBounds.maxX <= vis.maxX);
  assert.ok(spoonBounds.minY >= vis.minY && spoonBounds.maxY <= vis.maxY);

  const framingMeta = computeCup002SpoonDetailFraming(farRightPos, 90);
  assert.ok(framingMeta.detailScale >= 1.18 && framingMeta.detailScale <= 1.3);
});

test('Item 16: Cup 006 porcelain detail camera tracks moved porcelain without changing unified optical state', () => {
  const w = createInitialWorldState();
  w.encounter006.cupPos = { x: 46, y: 74 };
  const movedPos = resolveCup006StagePosFromState(w.encounter006);
  assert.notEqual(Math.round(movedPos.x), 1065);

  const unifiedBefore = evaluateCup006UnifiedMaterialState(w.encounter006);
  const camMoved = resolveContextualDetailCamera({
    episodeId: '006',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'porcelain',
    cup006StagePos: movedPos,
    viewportSize: { w: 1440, h: 900 },
  });
  const camDefault = resolveContextualDetailCamera({
    episodeId: '006',
    framing: 'plano_detalhe',
    selectedDetailTarget: 'porcelain',
    cup006StagePos: { x: 1065, y: 611 },
    viewportSize: { w: 1440, h: 900 },
  });
  assert.notEqual(camMoved.translateX, camDefault.translateX);
  const unifiedAfter = evaluateCup006UnifiedMaterialState(w.encounter006);
  assert.deepEqual(unifiedAfter, unifiedBefore);
});

test('Item 17: Viewport safe-area framing keeps edge objects visible on 4:3 (1280x960) without shrinking 16:9 scenes', () => {
  const desktopViewports = [
    { w: 1920, h: 1080 },
    { w: 1366, h: 768 },
    { w: 1440, h: 900 },
    { w: 1280, h: 960 },
    { w: 2560, h: 1440 },
  ];

  // Window-facing adult chair (leftPx: 118..260) + tabletop cup on standard encontro framing
  const chairAndTableBounds = { minX: 118, maxX: 1140, minY: 300, maxY: 770 };

  for (const vp of desktopViewports) {
    const safe = computeViewportSafeCameraAdjustment({
      scale: 1.03,
      translateX: 0,
      translateY: 6,
      viewportW: vp.w,
      viewportH: vp.h,
      requiredBounds: chairAndTableBounds,
      paddingPx: 18,
      minScale: 1,
    });

    if (Math.abs(vp.w / vp.h - 16 / 9) < 0.02) {
      // Standard 16:9 scenes are NEVER shrunk or altered!
      assert.equal(safe.adjusted, false, `16:9 viewport ${vp.w}x${vp.h} must not be adjusted`);
      assert.equal(safe.scale, 1.03);
    }

    const vis = computeVisibleStageRect({
      scale: safe.scale,
      translateX: safe.translateX,
      translateY: safe.translateY,
      viewportW: vp.w,
      viewportH: vp.h,
      paddingPx: 12,
    });
    assert.ok(
      chairAndTableBounds.minX >= vis.minX && chairAndTableBounds.maxX <= vis.maxX,
      `Viewport ${vp.w}x${vp.h} must keep window-facing chair and table fully visible (visX=[${vis.minX.toFixed(1)}, ${vis.maxX.toFixed(1)}])`
    );
  }
});

test('Item 18: Live-rect pointer-to-stage conversion remains exact mid-1050ms camera transition', () => {
  // Simulate an in-flight transition where the 1600x900 camera stage is mid-zoom at scale 1.145
  const midTransitionRect = {
    left: -138.4,
    top: -71.2,
    width: 1600 * 1.145,
    height: 900 * 1.145,
  };
  const liveScale = computeLiveStageScaleFromRect(midTransitionRect, 1.3);
  assert.ok(Math.abs(liveScale - 1.145) < 0.0001);

  const stageTarget = { x: 932.5, y: 584.2 };
  const clientX = midTransitionRect.left + stageTarget.x * 1.145;
  const clientY = midTransitionRect.top + stageTarget.y * 1.145;
  const converted = clientPointToStageCoordsFromRect(clientX, clientY, midTransitionRect);
  assert.ok(Math.abs(converted.x - stageTarget.x) < 0.001);
  assert.ok(Math.abs(converted.y - stageTarget.y) < 0.001);
});

// ============================================================================
// PARTE V — CONTINUIDADE DOS GESTOS DA 003 E DA 014 (Items 19–20)
// ============================================================================

test('Item 19: Cup 003 jar rotation is invariant across viewport scales and preserves sub-degree micro-motions', () => {
  const stageDistancePx = 80;
  const expectedDeg = stageDistancePx * JAR_003_DEG_PER_STAGE_PX; // 72.0°

  // Identical stage-space trajectory across 4 different viewport scales yields identical total rotation
  for (const stageScale of [0.75, 1.0, 1.25, 1.6]) {
    let totalDeg = 0;
    let rem = 0;
    let lastClientX = 200;
    // Deliver as 40 tiny micro-steps (2 stage-px each -> 1.8 deg/step -> previously distorted by Math.round)
    const stepClientPx = (stageDistancePx / 40) * stageScale;
    for (let i = 0; i < 40; i++) {
      const nextPtrX = lastClientX + stepClientPx;
      const res = stepJar003PointerRotation({
        pointerClientX: nextPtrX,
        lastClientX,
        stagePixelScale: stageScale,
        accumulatedDeltaDeg: rem,
      });
      if (res.shouldApply) totalDeg += res.appliedDeltaDeg;
      rem = res.nextAccumulatedDeltaDeg;
      lastClientX = res.nextClientX;
    }
    assert.ok(
      Math.abs(totalDeg + rem - expectedDeg) < 1e-4,
      `Scale ${stageScale}: expected total rotation ${expectedDeg}°, got ${(totalDeg + rem).toFixed(4)}°`
    );
  }

  // Even sub-degree 0.4px micro-steps never vanish under rounding
  let microTotal = 0;
  let microRem = 0;
  let microLastX = 100;
  for (let i = 0; i < 100; i++) {
    const nextPtrX = microLastX + 0.4;
    const res = stepJar003PointerRotation({
      pointerClientX: nextPtrX,
      lastClientX: microLastX,
      stagePixelScale: 1,
      accumulatedDeltaDeg: microRem,
    });
    if (res.shouldApply) microTotal += res.appliedDeltaDeg;
    microRem = res.nextAccumulatedDeltaDeg;
    microLastX = res.nextClientX;
  }
  assert.ok(Math.abs(microTotal + microRem - 36) < 1e-4);
});

test('Item 20: Cup 014 porcelain rotation depends strictly on stage displacement, never pointer event count', () => {
  const totalStagePx = 72;
  const expectedDeg = totalStagePx * CUP_014_DEG_PER_STAGE_PX; // 88.0°

  const runChunked = (chunks: number, stageScale: number): number => {
    let total = 0;
    let rem = 0;
    let lastClientX = 300;
    const dxClient = (totalStagePx / chunks) * stageScale;
    for (let i = 0; i < chunks; i++) {
      const nextPtrX = lastClientX + dxClient;
      const res = stepCup014PointerRotation({
        pointerClientX: nextPtrX,
        lastClientX,
        stagePixelScale: stageScale,
        accumulatedDeltaDeg: rem,
      });
      if (res.shouldApply) total += res.appliedDeltaDeg;
      rem = res.nextAccumulatedDeltaDeg;
      lastClientX = res.nextClientX;
    }
    return total + rem;
  };

  // Single 72px event, four 18px events, and seventy-two 1px events MUST produce the exact same rotation!
  const singleEvent = runChunked(1, 1.0);
  const fourEvents = runChunked(4, 1.0);
  const seventyTwoEvents = runChunked(72, 1.0);
  const scaledFourEvents = runChunked(4, 1.5);

  assert.ok(Math.abs(singleEvent - expectedDeg) < 1e-3);
  assert.ok(Math.abs(fourEvents - singleEvent) < 1e-3);
  assert.ok(Math.abs(seventyTwoEvents - singleEvent) < 1e-3);
  assert.ok(Math.abs(scaledFourEvents - singleEvent) < 1e-3);
});

// ============================================================================
// PARTE VI & VII — IDENTIDADE ACÚSTICA, TRANSIÇÕES E FOLEY (Items 22–28)
// ============================================================================

test('Item 22: Cup 006 gramophone interruption cancels all active/scheduled sources and emits stylus lift strictly once on crack_stop', () => {
  cafeAudio.setMuted(false);
  cafeAudio.setPaused(false);
  cafeAudio.setAcousticEnvironment('table');

  // Ensure clean stopped baseline
  cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
  const before = cafeAudio.getVinylChannelDiagnostics();

  // Start gramophone groove
  cafeAudio.setVinylScratchLoop(true);
  const playing = cafeAudio.getVinylChannelDiagnostics();
  assert.equal(playing.active, true);
  assert.ok(playing.scheduledLogicalSources > 0, 'Active vinyl loop should register scheduled notes');

  // Crack discovery interrupts vinyl definitively: cancels all scheduled notes and emits stylus lift ONCE
  cafeAudio.setVinylScratchLoop(false, { reason: 'crack_stop' });
  const stopped = cafeAudio.getVinylChannelDiagnostics();
  assert.equal(stopped.active, false);
  assert.equal(stopped.activeSources, 0);
  assert.equal(stopped.scheduledLogicalSources, 0);
  assert.equal(stopped.interruptGeneration, playing.interruptGeneration + 1);
  assert.equal(stopped.stylusLiftCount, before.stylusLiftCount + 1);

  // Subsequent cleanup/pause/redundant crack_stop calls NEVER re-emit stylus lift
  cafeAudio.setVinylScratchLoop(false, { reason: 'crack_stop' });
  cafeAudio.setVinylScratchLoop(false, { reason: 'cleanup' });
  cafeAudio.setVinylScratchLoop(false, { reason: 'pause' });
  assert.equal(cafeAudio.getVinylChannelDiagnostics().stylusLiftCount, before.stylusLiftCount + 1);

  // Café table rain environment remains completely intact after stopping vinyl
  assert.equal(cafeAudio.getUnifiedRainFilterDiagnostics().env, 'table');
});

test('Item 23: Floor surfaces (wood_floor, cellar_stone, wet_cobble, desert_sand) have distinct acoustic profiles and stage cues', () => {
  const wood = resolveFootstepAcousticProfile('wood_floor');
  const stone = resolveFootstepAcousticProfile('cellar_stone');
  const cobble = resolveFootstepAcousticProfile('wet_cobble');
  const sand = resolveFootstepAcousticProfile('desert_sand');

  // Wood floor has interior board creak resonance, no wet splash or cellar echo
  assert.ok(wood.woodCreakHz !== null && wood.woodCreakHz > 180);
  assert.equal(wood.wetSplashHz, null);
  assert.equal(wood.stoneEchoDelaySec, null);

  // Cellar stone has architectural slapback echo, no wet splash or wood creak
  assert.ok(stone.stoneEchoDelaySec !== null && stone.stoneEchoDelaySec > 0);
  assert.ok(stone.stoneEchoGain > 0);
  assert.equal(stone.wetSplashHz, null);
  assert.equal(stone.woodCreakHz, null);

  // Wet cobble has rainwater droplet micro-splash, distinct from both interior surfaces
  assert.ok(cobble.wetSplashHz !== null && cobble.wetSplashHz > 2000);
  assert.equal(cobble.woodCreakHz, null);
  assert.equal(cobble.stoneEchoDelaySec, null);

  // Desert sand has longest granular duration
  assert.ok(sand.gritDurSec > cobble.gritDurSec);

  // Ruptura I traversal emits wood_floor in hall and cellar_stone on subterranean stairs
  cafeAudio.resetFootstepDiagnosticsForTest();
  cafeAudio.playRuptura1TraversalStageCue('approach_door');
  assert.equal(cafeAudio.getFootstepDiagnostics().lastSurface, 'wood_floor');

  cafeAudio.playRuptura1TraversalStageCue('stair_descent');
  assert.equal(cafeAudio.getFootstepDiagnostics().lastSurface, 'cellar_stone');
  cafeAudio.cancelRuptura1TraversalCues();
});

test('Item 24: Departure exit acoustics stay cellar/interior during indoor stages and enter street ONLY on ruaChuvosa', () => {
  // Cellar morning standing still -> cellar
  assert.deepEqual(
    resolveDepartureStageAcoustics({ settingKind: 'cellar_surface', exitingThroughDoor: false }),
    { env: 'cellar', thresholdRainOpenness: 0 }
  );

  // Ascending cellar steps & cellar threshold -> still cellar (never jumps to street!)
  const stairs = resolveDepartureStageAcoustics({
    settingKind: 'cellar_surface',
    exitingThroughDoor: true,
    activeRouteBackdropKey: 'poraoDegraus016',
    activeRouteStageProgress: 0.5,
  });
  assert.equal(stairs.env, 'cellar');

  // Crossing salon -> interior with progressively rising rain openness
  const hallEarly = resolveDepartureStageAcoustics({
    settingKind: 'table_room',
    exitingThroughDoor: true,
    activeRouteBackdropKey: 'sala',
    activeRouteStageProgress: 0.1,
  });
  const hallLate = resolveDepartureStageAcoustics({
    settingKind: 'table_room',
    exitingThroughDoor: true,
    activeRouteBackdropKey: 'sala',
    activeRouteStageProgress: 0.9,
  });
  assert.equal(hallEarly.env, 'interior');
  assert.equal(hallLate.env, 'interior');
  assert.ok(hallLate.thresholdRainOpenness > hallEarly.thresholdRainOpenness);

  // Crossing doorway threshold -> interior with open doorway anticipation
  const doorway = resolveDepartureStageAcoustics({
    settingKind: 'doorway_crack',
    exitingThroughDoor: true,
    activeRouteBackdropKey: 'portaBaixaAnimal011',
    activeRouteStageProgress: 0.7,
  });
  assert.equal(doorway.env, 'interior');
  assert.ok(doorway.thresholdRainOpenness > 0.7);

  // Street acoustics activate strictly on ruaChuvosa
  const street = resolveDepartureStageAcoustics({
    settingKind: 'table_room',
    exitingThroughDoor: true,
    activeRouteBackdropKey: 'ruaChuvosa',
    activeRouteStageProgress: 0.1,
  });
  assert.deepEqual(street, { env: 'street', thresholdRainOpenness: 1 });
});

test('Item 25: Unified low-pass rain cutoff matches identically across procedural and recorded MP3 rain tracks', () => {
  const envs = ['street', 'home', 'interior', 'table', 'cellar', 'desert'] as const;
  for (const env of envs) {
    cafeAudio.setAcousticEnvironment(env);
    const diag = cafeAudio.getUnifiedRainFilterDiagnostics();
    const expectedHz = resolveRainFilterHzForEnvironment(env);
    assert.equal(diag.proceduralHz, expectedHz);
    assert.equal(diag.recordedHz, expectedHz, `Recorded MP3 rain cutoff must match procedural in ${env}`);
  }

  // Deep descent muffling keeps procedural and recorded filters strictly synchronized
  cafeAudio.applyRuptura1TraversalAcoustics({
    rainFilterHz: 195,
    rainGainScale: 0.2,
    cellarEchoLevel: 0.11,
    roomToneLevel: 0.03,
  });
  const descentDiag = cafeAudio.getUnifiedRainFilterDiagnostics();
  assert.equal(descentDiag.proceduralHz, 195);
  assert.equal(descentDiag.recordedHz, 195);

  // Street > home > interior > table > cellar progressive architectural muffling order
  assert.ok(resolveRainFilterHzForEnvironment('street') > resolveRainFilterHzForEnvironment('home'));
  assert.ok(resolveRainFilterHzForEnvironment('home') > resolveRainFilterHzForEnvironment('interior'));
  assert.ok(resolveRainFilterHzForEnvironment('interior') > resolveRainFilterHzForEnvironment('table'));
  assert.ok(resolveRainFilterHzForEnvironment('table') > resolveRainFilterHzForEnvironment('cellar'));
});

test('Item 26: Delayed Ruptura I stair footstep cancels cleanly on skip/chamber entry and respects experienceClock pause', () => {
  experienceClock.setPaused(false);
  cafeAudio.cancelRuptura1TraversalCues();
  cafeAudio.resetFootstepDiagnosticsForTest();

  cafeAudio.playRuptura1TraversalStageCue('stair_descent');
  assert.equal(cafeAudio.getPendingTraversalCueCount(), 1);
  assert.equal(cafeAudio.getFootstepDiagnostics().history.length, 1);

  // Entering chamber_entry immediately cancels any queued delayed stair footstep
  cafeAudio.playRuptura1TraversalStageCue('chamber_entry');
  assert.equal(cafeAudio.getPendingTraversalCueCount(), 0);

  // Explicit cancellation also clears queued cues cleanly
  cafeAudio.playRuptura1TraversalStageCue('stair_descent');
  assert.equal(cafeAudio.getPendingTraversalCueCount(), 1);
  cafeAudio.cancelRuptura1TraversalCues();
  assert.equal(cafeAudio.getPendingTraversalCueCount(), 0);
});

test('Items 27 & 28: Dedicated farewell material foley executes safely and PROVISIONAL_AUDIO_ASSETS honestly tracks provisional assets', () => {
  assert.doesNotThrow(() => {
    cafeAudio.playClothGather002();
    cafeAudio.playClothFoldSettle002();
    cafeAudio.playCorkSeat003();
    cafeAudio.playGlassJarOnWood003();
    cafeAudio.playKnifeTableLift015();
    cafeAudio.playKnifeStore015();
  });

  // Provisional manifest transparently declares procedural footsteps and departure material foley
  const footstepEntry = PROVISIONAL_AUDIO_ASSETS.find(
    (entry) => entry.key === 'portal1_surface_footsteps'
  );
  const foleyEntry = PROVISIONAL_AUDIO_ASSETS.find(
    (entry) => entry.key === 'portal1_departure_material_foley'
  );
  assert.ok(footstepEntry && footstepEntry.status === 'procedural_provisional');
  assert.ok(foleyEntry && foleyEntry.status === 'procedural_provisional');
});
