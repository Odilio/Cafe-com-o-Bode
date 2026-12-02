import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMovementForCup,
  getNextPortalCupId,
  isCupGestureSatisfiedByWorld,
  markPortalCupCompleted,
  PORTAL1_CUPS,
  PORTAL1_MOVEMENTS,
} from './portal1';
import { createCoffeeDrink, evaluateTableSimulation } from './simulation';
import { createInitialWorldState } from './storage';

test('Portal I defines 5 movements covering all 17 Xícaras continuously', () => {
  assert.equal(PORTAL1_MOVEMENTS.length, 5);
  assert.equal(PORTAL1_CUPS.length, 17);
  const flattened = PORTAL1_MOVEMENTS.flatMap((m) => m.cupIds);
  assert.equal(flattened.length, 17);
  assert.equal(flattened[0], '001');
  assert.equal(flattened[16], '017');
  assert.equal(getMovementForCup('005').id, 'mascaras');
  assert.equal(getMovementForCup('014').id, 'recuperacao');
  assert.equal(getNextPortalCupId('016'), '017');
  assert.equal(getNextPortalCupId('017'), null);
});

test('Xícara 002 completes when candle is extinguished or cloth blocks light', () => {
  const world = createInitialWorldState();
  world.tableObjects.vela.active = false;
  const snap = evaluateTableSimulation(world.tableObjects);
  assert.equal(isCupGestureSatisfiedByWorld('002', world, snap), true);
});

test('Xícara 003 completes when a coffee drink is created and saved', () => {
  const world = createInitialWorldState();
  const snap = evaluateTableSimulation(world.tableObjects);
  assert.equal(isCupGestureSatisfiedByWorld('003', world, snap), false);

  world.savedDrinks = [
    createCoffeeDrink({
      grain: 'meia_noite',
      aroma: 'cardamomo',
      method: 'sifao',
      customName: 'Nome no Escuro',
    }),
  ];
  assert.equal(isCupGestureSatisfiedByWorld('003', world, snap), true);
});

test('Xícara 004 completes when xicara is brought close to espelho', () => {
  const world = createInitialWorldState();
  world.tableObjects.xicara.x = 520;
  world.tableObjects.xicara.y = 330;
  world.tableObjects.espelho.x = 550;
  world.tableObjects.espelho.y = 265;
  const snap = evaluateTableSimulation(world.tableObjects);
  assert.equal(isCupGestureSatisfiedByWorld('004', world, snap), true);
});

test('Xícara 011 respects gentle distance: cloth near cup with candle far or extinguished', () => {
  const world = createInitialWorldState();
  world.tableObjects.pano.x = 460;
  world.tableObjects.pano.y = 460;
  world.tableObjects.xicara.x = 415;
  world.tableObjects.xicara.y = 455;
  world.tableObjects.vela.x = 180;
  world.tableObjects.vela.y = 320;
  world.tableObjects.vela.active = true;

  const snap = evaluateTableSimulation(world.tableObjects);
  assert.equal(isCupGestureSatisfiedByWorld('011', world, snap), true);

  // Moving candle too close scares the wounded animal
  world.tableObjects.vela.x = 440;
  world.tableObjects.vela.y = 410;
  assert.equal(isCupGestureSatisfiedByWorld('011', world, snap), false);
});

test('Xícara 014 completes when cracked teacup is rotated to its intact side', () => {
  const world = createInitialWorldState();
  const snap = evaluateTableSimulation(world.tableObjects);
  assert.equal(isCupGestureSatisfiedByWorld('014', world, snap), false);

  world.tableObjects.xicara.angle = 120;
  assert.equal(isCupGestureSatisfiedByWorld('014', world, snap), true);
});

test('markPortalCupCompleted is idempotent and updates lastObservation with transformation', () => {
  const base = createInitialWorldState();
  const once = markPortalCupCompleted(base, '005');
  assert.deepEqual(once.portal1.completedCups, ['005']);
  assert.ok(once.lastObservation.includes('Doçura demais'));

  const twice = markPortalCupCompleted(once, '005');
  assert.deepEqual(twice.portal1.completedCups, ['005']);
});
