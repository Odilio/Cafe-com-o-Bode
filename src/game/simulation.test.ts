import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToTable,
  createCoffeeDrink,
  createInitialTableObjects,
  evaluateTableSimulation,
  pourFromBule,
  segmentIntersectsCircle,
  stepTableSimulation,
} from './simulation';

test('cloth occlusion blocks direct candle light reaching an object behind it', () => {
  const objs = createInitialTableObjects();
  objs.vela = { ...objs.vela, x: 300, y: 400, active: true };
  objs.colher = { ...objs.colher, x: 600, y: 400 };
  // Place cloth far away first
  objs.pano = { ...objs.pano, x: 300, y: 200 };

  const openSnap = evaluateTableSimulation(objs);
  assert.equal(openSnap.blockedFromCandle.colher, false);
  assert.ok(openSnap.directLight.colher > 0.4);

  // Move cloth directly between candle and spoon
  objs.pano = { ...objs.pano, x: 450, y: 400 };
  const blockedSnap = evaluateTableSimulation(objs);
  assert.equal(blockedSnap.blockedFromCandle.colher, true);
  assert.equal(blockedSnap.directLight.colher, 0);
});

test('mirror reflects candle beam onto the plant when aligned', () => {
  const objs = createInitialTableObjects();
  // Candle at left-bottom, mirror at top-center facing downward-ish (90 deg = +Y)
  objs.vela = { ...objs.vela, x: 350, y: 450, active: true };
  objs.espelho = { ...objs.espelho, x: 500, y: 300, angle: 90 };
  // Symmetric reflection point across x=500 is (650, 450)
  objs.planta = { ...objs.planta, x: 650, y: 450 };
  objs.pano = { ...objs.pano, x: 200, y: 200 };

  const snap = evaluateTableSimulation(objs);
  assert.equal(snap.mirrorLit, true);
  assert.ok(snap.reflectedBeam !== null);
  assert.ok(
    snap.reflectedLight.planta > 0.3,
    `Expected reflected light on plant > 0.3, got ${snap.reflectedLight.planta}`
  );
});

test('hot coffee steam near mirror reveals Inscrição no Vapor unless blocked by cloth', () => {
  const objs = createInitialTableObjects();
  objs.xicara = { ...objs.xicara, x: 500, y: 340, fill: 0.9, heat: 0.95 };
  objs.espelho = { ...objs.espelho, x: 500, y: 260 };
  objs.pano = { ...objs.pano, x: 250, y: 500 };

  const steamed = evaluateTableSimulation(objs);
  assert.equal(steamed.manifestations.inscricao_vapor.active, true);
  assert.ok(steamed.steamExposure.espelho > 0.4);

  // Interpose cloth between cup and mirror
  objs.pano = { ...objs.pano, x: 500, y: 300 };
  const blocked = evaluateTableSimulation(objs);
  assert.equal(blocked.manifestations.inscricao_vapor.active, false);
});

test('paper near spoon captures O Ramo no Papel as registrable manifestation', () => {
  const objs = createInitialTableObjects();
  objs.colher = { ...objs.colher, x: 520, y: 420 };
  objs.papel = { ...objs.papel, x: 560, y: 440 };

  const snap = evaluateTableSimulation(objs);
  assert.equal(snap.manifestations.ramo_no_papel.active, true);
  assert.equal(snap.registrableManifestation, 'ramo_no_papel');
});

test('extinguished candle and cup near mirror awakens O Céu na Xícara', () => {
  const objs = createInitialTableObjects();
  objs.vela = { ...objs.vela, active: false };
  objs.xicara = { ...objs.xicara, x: 500, y: 340, fill: 0.85 };
  objs.espelho = { ...objs.espelho, x: 530, y: 270 };

  const snap = evaluateTableSimulation(objs);
  assert.equal(snap.manifestations.ceu_na_xicara.active, true);
});

test('pouring from bule waters plant and sustained light + resonance matures Manifestação Floral', () => {
  let objs = createInitialTableObjects();
  objs.vela = { ...objs.vela, x: 560, y: 360, active: true };
  objs.planta = { ...objs.planta, x: 680, y: 360, fill: 0.1, maturation: 0 };
  objs.colher = { ...objs.colher, x: 640, y: 420 };
  objs.pano = { ...objs.pano, x: 220, y: 260 };

  const res = pourFromBule(objs, 'planta');
  assert.equal(res.poured, true);
  objs = res.objects;
  assert.ok(objs.planta.fill >= 0.7);

  // Step 4 seconds of sustained conditions
  for (let i = 0; i < 20; i++) {
    objs = stepTableSimulation(objs, 0.2, 0);
  }
  assert.ok(
    objs.planta.maturation >= 0.65,
    `Expected plant maturation >= 0.65, got ${objs.planta.maturation}`
  );
  const snap = evaluateTableSimulation(objs);
  assert.equal(snap.manifestations.manifestacao_floral.active, true);
});

test('clampToTable keeps coordinates inside elliptical tabletop bounds', () => {
  const clamped = clampToTable(9999, 9999);
  assert.ok(clamped.x <= 870 && clamped.x >= 130);
  assert.ok(clamped.y <= 670 && clamped.y >= 160);
});

test('segmentIntersectsCircle detects midpoint intersection accurately', () => {
  assert.equal(segmentIntersectsCircle(0, 0, 100, 0, 50, 5, 20), true);
  assert.equal(segmentIntersectsCircle(0, 0, 100, 0, 50, 40, 20), false);
});

test('createCoffeeDrink preserves custom name and sensory metadata', () => {
  const drink = createCoffeeDrink({
    grain: 'orvalho_vidro',
    aroma: 'cardamomo',
    method: 'sifao',
    customName: 'Noite de Latão',
  });
  assert.equal(drink.name, 'Noite de Latão');
  assert.equal(drink.steamStrength, 1.0);
  assert.equal(drink.resonanceTag, 'estrela');
});
