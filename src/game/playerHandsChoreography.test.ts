import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceHandAnimationState,
  alignHandSpriteToContact,
  computeHandOcclusionMasks,
  computePlayerHandTransforms,
  createInitialHandPlaybackState,
  evaluateCupDragSipIntent,
  evaluateUnifiedSipTrajectory,
  HAND_SPRITE_LANDMARKS,
  PORCELAIN_LANDMARKS,
  resolveEncounter001SustainedHandGesture,
  resolveMorningHandAnchor,
  resolveMorningSustainedHandGesture,
  resolvePorcelainContactPoint,
} from './playerHandsChoreography';
import { ASSETS } from './assets';
import { createInitialWorldState } from './storage';
import { CUP005_STAIN_RECT } from './manipulationGrammar';
import { wipeStickySugarIn005 } from './morningsPortal1';
import {
  cutCordWithCleanKnifeIn015,
  moveCupFreelyAfterCutIn015,
  testCupCordTensionIn015,
} from './morningsPortal1Late';
import { resolveSituationalAcoustic010 } from './livingWorld';
import type { WorldState } from './types';

describe('playerHandsChoreography', () => {
  it('activates sustained cup_embrace on Episode 001 mov6_toque_xicara and preserves hand during drag (Item 1)', () => {
    const embrace = resolveEncounter001SustainedHandGesture({
      stepId: 'mov6_toque_xicara',
      showWideHallScene: false,
      showPlayerCup: true,
      isDraggingCup: false,
      isSippingAnim: false,
      bodeServingOrDrinking: false,
    });
    assert.equal(embrace, 'cup_embrace');

    // Item 1: Dragging the cup NEVER hides the player's hand — switches to continuous cup_drag_hold
    const dragging = resolveEncounter001SustainedHandGesture({
      stepId: 'mov6_toque_xicara',
      showWideHallScene: false,
      showPlayerCup: true,
      isDraggingCup: true,
      isSippingAnim: false,
      bodeServingOrDrinking: false,
    });
    assert.equal(dragging, 'cup_drag_hold');

    const sipping = resolveEncounter001SustainedHandGesture({
      stepId: 'mov4_mesa_servida',
      showWideHallScene: false,
      showPlayerCup: true,
      isDraggingCup: false,
      isSippingAnim: true,
      bodeServingOrDrinking: false,
    });
    assert.equal(sipping, 'cup_sip_hold');

    // Wide hall & Bode serving still cleanly suppress foreground hands
    assert.equal(
      resolveEncounter001SustainedHandGesture({
        stepId: 'mov6_toque_xicara',
        showWideHallScene: true,
        showPlayerCup: true,
        isDraggingCup: false,
        isSippingAnim: false,
        bodeServingOrDrinking: false,
      }),
      'idle'
    );
    assert.equal(
      resolveEncounter001SustainedHandGesture({
        stepId: 'mov6_toque_xicara',
        showWideHallScene: false,
        showPlayerCup: true,
        isDraggingCup: true,
        isSippingAnim: false,
        bodeServingOrDrinking: true,
      }),
      'idle'
    );
  });

  it('resolves Episode 006 two-handed beats and object-specific pinch/drag/suspension across Mornings (Items 4, 10-16)', () => {
    assert.equal(
      resolveMorningSustainedHandGesture({
        episodeId: '006',
        stepId: 'm006_rosto_mandibula',
        isHallContemplation: false,
        isAwayFromTable: false,
        isDraggingCup: false,
        isSippingAnim: false,
        bodeServingOrDrinking: false,
      }),
      'cup_approach'
    );
    assert.equal(
      resolveMorningSustainedHandGesture({
        episodeId: '006',
        stepId: 'm006_estalo_silencio',
        isHallContemplation: false,
        isAwayFromTable: false,
        isDraggingCup: false,
        isSippingAnim: false,
        bodeServingOrDrinking: false,
      }),
      'cup_embrace'
    );
    assert.equal(
      resolveMorningSustainedHandGesture({
        episodeId: '006',
        stepId: 'm006_calor_lareira',
        isHallContemplation: false,
        isAwayFromTable: false,
        isDraggingCup: false,
        isSippingAnim: false,
        bodeServingOrDrinking: false,
        cupHeldBothHands006: true,
      }),
      'cup_embrace'
    );

    // Dragging silver spoon, cork, cloth, knife, napkin, or lantern activates pinch_hold
    const spoonGesture = resolveMorningSustainedHandGesture({
      episodeId: '002',
      stepId: 'm002_explorar_colher',
      isHallContemplation: false,
      isAwayFromTable: false,
      isDraggingCup: false,
      isSippingAnim: false,
      bodeServingOrDrinking: false,
      activeObjectTarget: {
        x: 1270,
        y: 634,
        objectKind: 'spoon',
        contactRegion: 'object_pinch',
        activeDrag: true,
      },
    });
    assert.equal(spoonGesture, 'pinch_hold');

    // Episode 013 bell freeze holds pinching hand suspended mid-air
    const bellFrozenGesture = resolveMorningSustainedHandGesture({
      episodeId: '013',
      stepId: 'm013_sino_interrupcao',
      isHallContemplation: false,
      isAwayFromTable: false,
      isDraggingCup: false,
      isSippingAnim: false,
      bodeServingOrDrinking: false,
      activeObjectTarget: {
        x: 912,
        y: 556,
        objectKind: 'spoon',
        contactRegion: 'object_pinch',
        suspendedMidAir: true,
      },
    });
    assert.equal(bellFrozenGesture, 'pinch_hold');
  });

  it('computes symmetric cradling geometry with restrained warmth (zero golden halo, Item 8) and back-finger occlusion (Item 3)', () => {
    const resting = computePlayerHandTransforms(
      'cup_embrace',
      'resting',
      { x: 800, y: 690, cupWidthPx: 188 },
      { cupHeat: 0.92, cupFill: 0.95, reducedMotion: false }
    );
    assert.equal(resting.leftHand.visible, true);
    assert.equal(resting.rightHand.visible, true);
    assert.equal(resting.leftHand.src, ASSETS.maoJogadorEsquerdaXicara);
    assert.equal(resting.rightHand.src, ASSETS.maoJogadorDireitaXicara);
    assert.equal(resting.leftHand.translateX, 0);
    assert.equal(resting.rightHand.translateX, 0);
    assert.ok(resting.leftHand.centerX < 800);
    assert.ok(resting.rightHand.centerX > 800);
    assert.equal(resting.leftHand.wrapsBehindPorcelain, true);
    assert.equal(resting.rightHand.wrapsBehindPorcelain, true);
    // Item 8: Warmth is communicated via posture/steam/sound/text — never a bright golden aura
    assert.equal(resting.showWarmthGlow, false);
    assert.equal(resting.warmthOpacity, 0);
  });

  it('aligns measured anatomical landmarks accurately for crack fingertip touch (Item 13) and pinch-grip objects (Items 2, 10-12)', () => {
    const cupAnchor = { x: 800, y: 680, cupWidthPx: 166, cupHeightPx: 136 } as const;
    const crackPoint = resolvePorcelainContactPoint(cupAnchor, 'crack');
    const handlePoint = resolvePorcelainContactPoint(cupAnchor, 'handle');
    assert.ok(
      Math.hypot(crackPoint.x - cupAnchor.x, crackPoint.y - cupAnchor.y) > 10,
      'Hairline crack landmark must not collapse onto cup center'
    );
    assert.ok(
      crackPoint.x < handlePoint.x,
      'Crack landmark on cup body sits left of exterior handle'
    );

    const crackTouch = computePlayerHandTransforms(
      'fingertip_touch',
      'resting',
      { ...cupAnchor, objectKind: 'cup', contactRegion: 'crack' },
      { reducedMotion: false }
    );
    assert.equal(crackTouch.leftHand.visible, false);
    assert.equal(crackTouch.rightHand.visible, true);
    assert.equal(crackTouch.rightHand.src, ASSETS.maoJogadorDireitaToque);
    // Reconstruct indexTip stage coordinate from centerX/centerY and verify it lands directly on crackPoint!
    const touchLm = HAND_SPRITE_LANDMARKS.rightTouch.indexTip;
    const renderedTipX =
      crackTouch.rightHand.centerX + (touchLm.x - 0.5) * crackTouch.rightHand.sizePx;
    const renderedTipY =
      crackTouch.rightHand.centerY + (touchLm.y - 0.5) * crackTouch.rightHand.sizePx;
    assert.ok(Math.abs(renderedTipX - crackPoint.x) < 1.5);
    assert.ok(Math.abs(renderedTipY - crackPoint.y) < 1.5);

    // Pinch-grip alignment uses the dedicated painted pinch sprite
    const corkTarget = {
      x: 819,
      y: 472,
      cupWidthPx: 146,
      objectKind: 'cork' as const,
      contactRegion: 'object_pinch' as const,
      activeDrag: true,
    };
    const pinch = computePlayerHandTransforms('pinch_hold', 'resting', corkTarget, {
      reducedMotion: false,
    });
    assert.equal(pinch.rightHand.src, ASSETS.maoJogadorDireitaPinca);
    const pinchLm = HAND_SPRITE_LANDMARKS.rightPinch.thumbIndexPinch;
    const alignedPinch = alignHandSpriteToContact(
      'rightPinch',
      'thumbIndexPinch',
      { x: corkTarget.x, y: corkTarget.y },
      pinch.rightHand.sizePx
    );
    const actualPinchX = alignedPinch.centerX + (pinchLm.x - 0.5) * pinch.rightHand.sizePx;
    const actualPinchY = alignedPinch.centerY + (pinchLm.y - 0.5) * pinch.rightHand.sizePx;
    assert.ok(Math.abs(actualPinchX - corkTarget.x) < 0.5);
    assert.ok(Math.abs(actualPinchY - corkTarget.y) < 0.5);
    assert.ok(PORCELAIN_LANDMARKS.crack.x > 0.5 && PORCELAIN_LANDMARKS.crack.x < 0.75);
  });

  it('evaluates unified single-trajectory sip across reaching, lifting, sipping, returning, and releasing (Item 5)', () => {
    const reach = evaluateUnifiedSipTrajectory(0.08, { reducedMotion: false });
    const lift = evaluateUnifiedSipTrajectory(0.32, { reducedMotion: false });
    const apex = evaluateUnifiedSipTrajectory(0.54, { reducedMotion: false });
    const ret = evaluateUnifiedSipTrajectory(0.78, { reducedMotion: false });
    const release = evaluateUnifiedSipTrajectory(0.95, { reducedMotion: false });

    assert.equal(reach.phase, 'reaching');
    assert.equal(reach.cupLiftY, 0);
    assert.equal(reach.saucerDetachedRatio, 0);

    assert.equal(lift.phase, 'lifting');
    assert.ok(lift.cupLiftY < -10);
    assert.ok(lift.saucerDetachedRatio > 0.25);

    assert.equal(apex.phase, 'sipping');
    assert.ok(apex.cupLiftY < -45, 'Cup lifts visibly off the grounded saucer at sip apex');
    assert.ok(apex.cupRotateDeg < -5, 'Cup tilts gently toward lips');
    assert.ok(apex.saucerDetachedRatio > 0.9, 'Saucer stays clearly separated on table at apex');
    assert.ok(apex.steamOffsetY < -40, 'Steam follows the lifted cup rim');

    assert.equal(ret.phase, 'returning');
    assert.ok(ret.cupLiftY > apex.cupLiftY && ret.cupLiftY <= 0);

    assert.equal(release.phase, 'releasing');
    assert.equal(release.cupLiftY, 0);
    assert.equal(release.saucerDetachedRatio, 0);
  });

  it('freezes hand animation at exact sub-pixel coordinates when experienceClock dtMs === 0 (Item 6)', () => {
    const anchor = { x: 800, y: 690, cupWidthPx: 188 };
    const initial = createInitialHandPlaybackState(
      computePlayerHandTransforms('idle', 'idle', anchor, { reducedMotion: false })
    );
    const target = computePlayerHandTransforms('cup_embrace', 'resting', anchor, {
      reducedMotion: false,
    });
    const entered = advanceHandAnimationState(initial, target, 16, { reducedMotion: false });
    const midMotion = advanceHandAnimationState(entered, target, 120, { reducedMotion: false });
    assert.ok(midMotion.right.opacity > 0.05 && midMotion.right.opacity < 0.95);

    // Pause freeze: dtMs = 0 must keep every single coordinate and opacity bit-identical
    const frozen = advanceHandAnimationState(midMotion, target, 0, { reducedMotion: false });
    assert.deepEqual(frozen, midMotion);
  });

  it('anchors Episode 006, Episode 014, and active tabletop object overrides accurately', () => {
    const anchor006 = resolveMorningHandAnchor('006', { x: 800, y: 680 }, 0);
    assert.equal(anchor006.x, 1065);
    assert.equal(anchor006.y, 611);
    assert.equal(anchor006.cupWidthPx, 166);

    const anchor014 = resolveMorningHandAnchor('014', { x: 800, y: 680 }, 0, false);
    assert.equal(anchor014.x, 1060);
    assert.equal(anchor014.y, 604);
    assert.equal(anchor014.cupWidthPx, 204);

    const anchor014Other = resolveMorningHandAnchor('014', { x: 800, y: 680 }, 0, true);
    assert.equal(anchor014Other.x, 975);

    const override = resolveMorningHandAnchor('002', { x: 800, y: 680 }, 0, false, {
      x: 1280,
      y: 634,
      objectKind: 'spoon',
      contactRegion: 'object_pinch',
      activeDrag: true,
    });
    assert.equal(override.objectKind, 'spoon');
    assert.equal(override.x, 1280);
  });

  it('requires real rubbed displacement over sticky sugar to tear the 005 napkin — micro-jitter never tears (Item 14)', () => {
    const base = createInitialWorldState();
    const cx = Math.round((CUP005_STAIN_RECT.minX + CUP005_STAIN_RECT.maxX) / 2);
    const cy = Math.round((CUP005_STAIN_RECT.minY + CUP005_STAIN_RECT.maxY) / 2);
    let w: WorldState = {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '005' },
      encounter005: { ...base.encounter005, napkinPos: { x: cx, y: cy } },
    };

    // Repeated near-stationary pointer jitter (< 4 logical units) over the stain must NEVER tear
    for (let i = 0; i < 18; i += 1) {
      w = wipeStickySugarIn005(w, {
        napkinPos: { x: cx + (i % 2 === 0 ? 1 : -1), y: cy + (i % 2 === 0 ? 1 : -1) },
      }).world;
    }
    assert.equal(w.encounter005.napkinState, 'intact');
    assert.equal(w.encounter005.sugarWipeProgress ?? 0, 0);

    // Genuine dragging displacement across the sticky patch progressively stretches and tears the napkin
    const dragPoints = [
      { x: cx - 32, y: cy },
      { x: cx - 10, y: cy + 4 },
      { x: cx + 14, y: cy - 3 },
      { x: cx + 34, y: cy + 2 },
      { x: cx + 8, y: cy - 4 },
      { x: cx - 18, y: cy + 3 },
    ];
    for (const pt of dragPoints) {
      w = wipeStickySugarIn005(w, { napkinPos: pt }).world;
    }
    assert.ok((w.encounter005.sugarWipeProgress ?? 0) >= 0.88);
    assert.equal(w.encounter005.napkinState, 'torn_sticky');
    assert.equal(w.encounter005.sugarMessState, 'spread_sticky');
  });

  it('requires perceptible displacement after cutting the 015 cord before marking free cup movement (Item 16)', () => {
    const base = createInitialWorldState();
    let w: WorldState = {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '015' },
    };
    w = testCupCordTensionIn015(w, { x: 64, y: 66 }).world;
    w = cutCordWithCleanKnifeIn015(w, 'player', undefined, { accessibleShortcut: true }).world;
    assert.equal(w.encounter015.cordCut, true);

    const startX = w.encounter015.cupX ?? 38;
    const startY = w.encounter015.cupY ?? 58;
    // Tiny 3% micro-nudge moves cup physically without falsely concluding perceptible free movement
    w = moveCupFreelyAfterCutIn015(w, { x: startX + 3, y: startY }).world;
    assert.equal(w.encounter015.cupX, startX + 3);
    assert.equal(w.encounter015.cupMovedFreelyAfterCut, false);
    assert.equal(w.encounter015.cordCut, true);

    // Perceptible displacement (>= 7 stage % units) registers free movement and never restores cord
    w = moveCupFreelyAfterCutIn015(w, { x: startX + 14, y: startY }).world;
    assert.equal(w.encounter015.cupMovedFreelyAfterCut, true);
    assert.equal(w.encounter015.cordCut, true);
  });

  it('routes dedicated painted hand sprites automatically for fabric, knife, lantern, and pinch objects with valid landmarks (Item 25)', () => {
    const cases: Array<[
      'cloth_002' | 'mirror_cloth' | 'knife' | 'lantern' | 'spoon' | 'cork' | 'key',
      string,
    ]> = [
      ['cloth_002', ASSETS.maoJogadorDireitaTecido],
      ['mirror_cloth', ASSETS.maoJogadorDireitaTecido],
      ['knife', ASSETS.maoJogadorDireitaFaca],
      ['lantern', ASSETS.maoJogadorDireitaLamparina],
      ['spoon', ASSETS.maoJogadorDireitaPinca],
      ['cork', ASSETS.maoJogadorDireitaPinca],
      ['key', ASSETS.maoJogadorDireitaPinca],
    ];

    for (const [objectKind, expectedSrc] of cases) {
      const result = computePlayerHandTransforms(
        'pinch_hold',
        'resting',
        {
          x: 900,
          y: 560,
          cupWidthPx: 170,
          objectKind,
          contactRegion: 'object_pinch',
          activeDrag: true,
        },
        { reducedMotion: false }
      );
      assert.equal(result.rightHand.visible, true, `Hand must be visible for ${objectKind}`);
      assert.equal(result.rightHand.src, expectedSrc, `Expected dedicated painted sprite for ${objectKind}`);
    }

    for (const key of ['rightFabric', 'rightKnife', 'rightLantern'] as const) {
      const lm = HAND_SPRITE_LANDMARKS[key];
      for (const pt of [lm.palmContact, lm.thumbIndexPinch, lm.indexTip, lm.wristOrigin]) {
        assert.ok(pt.x >= 0 && pt.x <= 1, `${key} landmark x out of bounds: ${pt.x}`);
        assert.ok(pt.y >= 0 && pt.y <= 1, `${key} landmark y out of bounds: ${pt.y}`);
      }
    }
  });

  it('tracks active drags 1:1 with zero exponential lag once contactLock is established (Part I — Item 1)', () => {
    const startAnchor = { x: 800, y: 690, cupWidthPx: 188, activeDrag: true };
    const movedAnchor = { x: 1080, y: 620, cupWidthPx: 188, activeDrag: true };
    const startTarget = computePlayerHandTransforms('cup_drag_hold', 'resting', startAnchor, {
      reducedMotion: false,
    });
    const initial = createInitialHandPlaybackState(startTarget);
    // Establish contact first
    const locked = advanceHandAnimationState(initial, startTarget, 16, {
      reducedMotion: false,
      contactLock: true,
    });
    assert.equal(locked.right.contactLocked, true);

    // Rapid single-frame displacement (280px right, 70px up) MUST track 1:1 on contact point with zero lag
    const movedTarget = computePlayerHandTransforms('cup_drag_hold', 'resting', movedAnchor, {
      reducedMotion: false,
    });
    const tracked = advanceHandAnimationState(locked, movedTarget, 16, {
      reducedMotion: false,
      contactLock: true,
    });
    assert.equal(tracked.right.centerX, movedTarget.rightHand.centerX);
    assert.equal(tracked.right.centerY, movedTarget.rightHand.centerY);
    assert.equal(tracked.right.sizePx, movedTarget.rightHand.sizePx);
    assert.equal(tracked.right.contactLocked, true);
  });

  it('computes strictly complementary back/front occlusion masks for cup wrapping (Part I — Item 3)', () => {
    const rightMasks = computeHandOcclusionMasks('rightCup', true);
    const leftMasks = computeHandOcclusionMasks('leftCup', true);
    const unwrapped = computeHandOcclusionMasks('rightCup', false);

    assert.ok(rightMasks.backClipPath?.startsWith('polygon('));
    assert.ok(rightMasks.frontClipPath?.startsWith('polygon('));
    assert.notEqual(rightMasks.backClipPath, rightMasks.frontClipPath);
    assert.ok(leftMasks.backClipPath?.startsWith('polygon('));
    assert.ok(leftMasks.frontClipPath?.startsWith('polygon('));
    assert.notEqual(leftMasks.backClipPath, rightMasks.backClipPath);
    assert.equal(unwrapped.backClipPath, undefined);
    assert.equal(unwrapped.frontClipPath, undefined);
  });

  it('classifies pull-toward-self cup drag as sip intent while keeping lateral moves as tabletop drag (Part II — Item 5)', () => {
    // Lateral tabletop repositioning should NOT trigger sip intent
    const lateral = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 660,
      curStageX: 940,
      curStageY: 672,
      canSip: true,
    });
    assert.equal(lateral.intentRatio, 0);
    assert.equal(lateral.readyToSip, false);

    // Deliberate pull toward the protagonist's chest (+Y in 1600x900 stage) activates lift preview and readyToSip
    const pullTowardSelf = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 660,
      curStageX: 814,
      curStageY: 752,
      canSip: true,
    });
    assert.ok(pullTowardSelf.intentRatio > 0.85);
    assert.equal(pullTowardSelf.readyToSip, true);
    assert.ok(pullTowardSelf.previewLiftY < -10);
    assert.ok(pullTowardSelf.previewTiltDeg < -2);

    // Sliding back onto the table cancels sip intent cleanly before release
    const cancelled = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 660,
      curStageX: 810,
      curStageY: 668,
      canSip: true,
    });
    assert.equal(cancelled.intentRatio, 0);
    assert.equal(cancelled.readyToSip, false);

    // Empty or blocked cup cannot initiate sip intent
    const emptyPull = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 660,
      curStageX: 800,
      curStageY: 770,
      canSip: false,
    });
    assert.equal(emptyPull.intentRatio, 0);
    assert.equal(emptyPull.readyToSip, false);
  });

  it('accumulates slow continuous 1-unit napkin steps over sticky sugar to tear cleanly in Cup 005 (Part III — Item 9)', () => {
    const base = createInitialWorldState();
    const minX = CUP005_STAIN_RECT.minX + 10;
    const cy = Math.round((CUP005_STAIN_RECT.minY + CUP005_STAIN_RECT.maxY) / 2);
    let w: WorldState = {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '005' },
      encounter005: { ...base.encounter005, napkinPos: { x: minX, y: cy } },
    };

    // Slow, careful 1-unit continuous horizontal rub across the stain and back MUST accumulate to a tear
    for (let x = minX; x <= CUP005_STAIN_RECT.maxX - 8; x += 1) {
      w = wipeStickySugarIn005(w, { napkinPos: { x, y: cy } }).world;
    }
    for (let x = CUP005_STAIN_RECT.maxX - 8; x >= minX; x -= 1) {
      w = wipeStickySugarIn005(w, { napkinPos: { x, y: cy + 2 } }).world;
    }
    assert.equal(w.encounter005.napkinState, 'torn_sticky');
    assert.equal(w.encounter005.sugarMessState, 'spread_sticky');
  });

  it('recognizes cumulative gentle post-cut pushes and cord-radius escape in Cup 015 (Part III — Item 13)', () => {
    const base = createInitialWorldState();
    let w: WorldState = {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '015' },
    };
    w = testCupCordTensionIn015(w, { x: 64, y: 66 }).world;
    w = cutCordWithCleanKnifeIn015(w, 'player', undefined, { accessibleShortcut: true }).world;
    const startX = w.encounter015.cupX ?? 38;
    const startY = w.encounter015.cupY ?? 58;

    // Three gentle 3-unit pushes in the same direction (total 9 units from cutOriginPos) must register freedom
    w = moveCupFreelyAfterCutIn015(w, { x: startX - 3, y: startY }).world;
    assert.equal(w.encounter015.cupMovedFreelyAfterCut, false);
    w = moveCupFreelyAfterCutIn015(w, { x: startX - 6, y: startY }).world;
    assert.equal(w.encounter015.cupMovedFreelyAfterCut, false);
    w = moveCupFreelyAfterCutIn015(w, { x: startX - 9, y: startY }).world;
    assert.equal(w.encounter015.cupMovedFreelyAfterCut, true);
    assert.equal(w.encounter015.bodeKnifeStage, 'cleaning');
  });

  it('keeps hand visibly anchored to suspended sugar spoon after Cup 013 bell interruption (Part V — Item 19)', () => {
    const spoonTarget = {
      x: 912,
      y: 518,
      cupWidthPx: 140,
      objectKind: 'spoon' as const,
      contactRegion: 'object_pinch' as const,
      activeDrag: false,
      suspendedMidAir: true,
    };
    const sustained = resolveMorningSustainedHandGesture({
      episodeId: '013',
      stepId: 'm013_sino_e_silencio',
      isHallContemplation: false,
      isAwayFromTable: false,
      isDraggingCup: false,
      isSippingAnim: false,
      bodeServingOrDrinking: false,
      activeObjectTarget: spoonTarget,
    });
    assert.equal(sustained, 'pinch_hold');

    const transforms = computePlayerHandTransforms(
      sustained,
      'resting',
      {
        x: 912,
        y: 518,
        cupWidthPx: 140,
        objectKind: 'spoon',
        contactRegion: 'object_pinch',
        activeDrag: false,
      },
      { reducedMotion: false }
    );
    assert.equal(transforms.rightHand.visible, true);
    assert.equal(transforms.rightHand.src, ASSETS.maoJogadorDireitaPinca);
    assert.ok(Math.abs(transforms.rightHand.centerX - 912) < 90);
    assert.ok(Math.abs(transforms.rightHand.centerY - 518) < 120);
  });

  it('triggers Cup 010 environmental acoustics without requiring text reveal and sharpens arrival when facing door (Part V — Item 18)', () => {
    const base = createInitialWorldState();
    const w010Table: WorldState = {
      ...base,
      dramaturgia: { ...base.dramaturgia, activeEpisodeId: '010' },
      encounter010: { ...base.encounter010, spatialZone: 'table' },
    };
    const w010Door: WorldState = {
      ...w010Table,
      encounter010: { ...w010Table.encounter010, spatialZone: 'behind_chair_door' },
    };
    const atTable = resolveSituationalAcoustic010(w010Table, { paused: false });
    const atDoor = resolveSituationalAcoustic010(w010Door, { paused: false });
    assert.ok(atTable !== null);
    assert.ok(atDoor !== null);
    assert.equal(atTable.choiceId, 'escutar_arranhao_010');
    assert.equal(atDoor.choiceId, 'escutar_arranhao_010');
    assert.ok(atDoor.delayMs < atTable.delayMs, 'Looking toward the door sharpens environmental cue arrival');
  });

  it('registers painted dark wool forearm sleeve and preserves grab-point offset on mirror cloth and lantern (Part VI — Items 21–22)', () => {
    assert.ok(
      typeof ASSETS.mangaTecidoJogador === 'string' && ASSETS.mangaTecidoJogador.includes('manga_tecido_jogador'),
      'Painted wool forearm sleeve asset must be registered'
    );

    const clothCenter = computePlayerHandTransforms(
      'pinch_hold',
      'resting',
      {
        x: 800,
        y: 450,
        cupWidthPx: 220,
        objectKind: 'mirror_cloth',
        contactRegion: 'object_pinch',
        grabOffsetX: 0,
        grabOffsetY: 0,
        activeDrag: true,
      },
      { reducedMotion: false }
    );
    const clothCornerGrab = computePlayerHandTransforms(
      'pinch_hold',
      'resting',
      {
        x: 800,
        y: 450,
        cupWidthPx: 220,
        objectKind: 'mirror_cloth',
        contactRegion: 'object_pinch',
        grabOffsetX: 48,
        grabOffsetY: -36,
        activeDrag: true,
      },
      { reducedMotion: false }
    );
    assert.equal(clothCornerGrab.rightHand.src, ASSETS.maoJogadorDireitaTecido);
    assert.ok(
      clothCornerGrab.rightHand.centerX > clothCenter.rightHand.centerX + 12,
      'Hand shifts toward real horizontal grab point on mirror cloth'
    );
    assert.ok(
      clothCornerGrab.rightHand.centerY < clothCenter.rightHand.centerY - 10,
      'Hand shifts toward real vertical grab point on mirror cloth'
    );
  });

  it('continues evaluateUnifiedSipTrajectory seamlessly from drag-reached entryOrigin with zero snap-back (Part I — Item 1)', () => {
    const intent = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 660,
      curStageX: 804,
      curStageY: 742,
      canSip: true,
    });
    assert.equal(intent.readyToSip, true);
    assert.equal(intent.liftStage, 'poised_to_sip');
    assert.ok(intent.saucerDetachedRatio > 0.8);

    const entryOrigin = {
      liftY: intent.previewLiftY,
      tiltDeg: intent.previewTiltDeg,
      scale: intent.previewScale,
      offsetX: 0,
    };

    const atStart = evaluateUnifiedSipTrajectory(0.2, { entryOrigin });
    assert.equal(atStart.phase, 'lifting');
    assert.equal(atStart.cupLiftY, entryOrigin.liftY, 'Lift start must match drag preview liftY exactly');
    assert.equal(atStart.cupRotateDeg, entryOrigin.tiltDeg, 'Lift start must match drag preview tiltDeg exactly');
    assert.equal(atStart.cupScale, entryOrigin.scale, 'Lift start must match drag preview scale exactly');
    assert.ok(atStart.saucerDetachedRatio > 0.5, 'Saucer remains detached seamlessly at handoff');

    const midLift = evaluateUnifiedSipTrajectory(0.32, { entryOrigin });
    assert.ok(midLift.cupLiftY < atStart.cupLiftY, 'Cup continues rising smoothly toward lips');
    assert.ok(midLift.cupRotateDeg < atStart.cupRotateDeg, 'Cup continues tilting toward lips');

    const atReturn = evaluateUnifiedSipTrajectory(0.9, { entryOrigin });
    assert.equal(atReturn.cupLiftY, 0, 'Cup returns cleanly to the oak surface after drinking');
    assert.equal(atReturn.saucerDetachedRatio, 0);
  });

  it('protects Cup 004 two-cup comparison repositioning from accidental pull-to-sip while allowing deliberate lifts (Part I — Item 2)', () => {
    // Repositioning downward/diagonally during Cup 004 comparison must remain pure table sliding
    const compareReposition = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 640,
      curStageX: 774,
      curStageY: 682,
      canSip: true,
      isComparingCups: true,
    });
    assert.equal(compareReposition.intentRatio, 0);
    assert.equal(compareReposition.liftStage, 'sliding');
    assert.equal(compareReposition.readyToSip, false);

    // Even a moderate 42px downward nudge in Cup 004 stays safe
    const moderatePull004 = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 640,
      curStageX: 802,
      curStageY: 682,
      canSip: true,
      isComparingCups: true,
    });
    assert.equal(moderatePull004.intentRatio, 0);
    assert.equal(moderatePull004.readyToSip, false);

    // A deliberate vertical pull toward the foreground rim in Cup 004 detaches and prepares a sip
    const deliberatePull004 = evaluateCupDragSipIntent({
      startStageX: 800,
      startStageY: 640,
      curStageX: 804,
      curStageY: 752,
      canSip: true,
      isComparingCups: true,
    });
    assert.equal(deliberatePull004.readyToSip, true);
    assert.equal(deliberatePull004.liftStage, 'poised_to_sip');
    assert.ok(deliberatePull004.saucerDetachedRatio > 0.8);

    // Hand adapts visibly from tabletop drag grip into fuller lifted support posture
    const slideHand = computePlayerHandTransforms(
      'cup_drag_hold',
      'resting',
      { x: 800, y: 660, cupWidthPx: 188, activeDrag: true, liftIntentRatio: 0 },
      { reducedMotion: false }
    );
    const liftHand = computePlayerHandTransforms(
      'cup_drag_hold',
      'resting',
      { x: 800, y: 636, cupWidthPx: 188, activeDrag: true, objectRotateDeg: -6.5, liftIntentRatio: 0.92 },
      { reducedMotion: false }
    );
    assert.ok(liftHand.rightHand.scale > slideHand.rightHand.scale);
    assert.equal(liftHand.showTableShadow, false, 'Tabletop wrist shadow lifts away as cup detaches');
  });
});
