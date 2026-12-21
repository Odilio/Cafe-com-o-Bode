import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlayerHandTransforms,
  resolveEncounter001SustainedHandGesture,
  resolveMorningHandAnchor,
  resolveMorningSustainedHandGesture,
} from './playerHandsChoreography';
import { ASSETS } from './assets';

describe('playerHandsChoreography', () => {
  it('activates sustained cup_embrace on Episode 001 mov6_toque_xicara beat', () => {
    const gesture = resolveEncounter001SustainedHandGesture({
      stepId: 'mov6_toque_xicara',
      showWideHallScene: false,
      showPlayerCup: true,
      isDraggingCup: false,
      isSippingAnim: false,
      bodeServingOrDrinking: false,
    });
    assert.equal(gesture, 'cup_embrace');
  });

  it('suppresses Episode 001 hands while dragging cup, during wide hall, or when Bode drinks', () => {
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
        bodeServingOrDrinking: false,
      }),
      'idle'
    );
    assert.equal(
      resolveEncounter001SustainedHandGesture({
        stepId: 'mov4_mesa_servida',
        showWideHallScene: false,
        showPlayerCup: true,
        isDraggingCup: false,
        isSippingAnim: true,
        bodeServingOrDrinking: false,
      }),
      'cup_sip_hold'
    );
  });

  it('resolves Episode 006 two-handed approach and porcelain embrace beats', () => {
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
  });

  it('computes symmetric cradling geometry & ceramic warmth glow when resting on a hot cup', () => {
    const resting = computePlayerHandTransforms(
      'cup_embrace',
      'resting',
      { x: 800, y: 690, cupWidthPx: 188 },
      { cupHeat: 0.82, cupFill: 0.9, reducedMotion: false }
    );
    assert.equal(resting.leftHand.visible, true);
    assert.equal(resting.rightHand.visible, true);
    assert.equal(resting.leftHand.src, ASSETS.maoJogadorEsquerdaXicara);
    assert.equal(resting.rightHand.src, ASSETS.maoJogadorDireitaXicara);
    assert.equal(resting.leftHand.translateX, 0);
    assert.equal(resting.rightHand.translateX, 0);
    assert.ok(resting.leftHand.centerX < 800);
    assert.ok(resting.rightHand.centerX > 800);
    assert.equal(resting.showWarmthGlow, true);
    assert.ok(resting.warmthOpacity > 0.3);

    // Cold/empty cup suppresses warmth aura
    const cold = computePlayerHandTransforms(
      'cup_embrace',
      'resting',
      { x: 800, y: 690, cupWidthPx: 188 },
      { cupHeat: 0.1, cupFill: 0.0, reducedMotion: false }
    );
    assert.equal(cold.showWarmthGlow, false);
    assert.equal(cold.warmthOpacity, 0);
  });

  it('keeps fingertip_touch single-handed with dedicated touch sprite and honors reducedMotion', () => {
    const enteringNormal = computePlayerHandTransforms(
      'fingertip_touch',
      'entering',
      { x: 800, y: 680, cupWidthPx: 166 },
      { reducedMotion: false }
    );
    assert.equal(enteringNormal.leftHand.visible, false);
    assert.equal(enteringNormal.rightHand.visible, true);
    assert.equal(enteringNormal.rightHand.src, ASSETS.maoJogadorDireitaToque);
    assert.ok(enteringNormal.rightHand.translateY > 0);

    const enteringReduced = computePlayerHandTransforms(
      'fingertip_touch',
      'entering',
      { x: 800, y: 680, cupWidthPx: 166 },
      { reducedMotion: true }
    );
    assert.equal(enteringReduced.rightHand.translateX, 0);
    assert.equal(enteringReduced.rightHand.translateY, 0);
    assert.ok(enteringReduced.rightHand.opacity > 0.9);
  });

  it('anchors Episode 006 and Episode 014 hands onto their dedicated porcelain cup coordinates', () => {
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
  });
});
