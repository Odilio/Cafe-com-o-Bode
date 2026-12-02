import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToTable,
  createCoffeeDrink,
  createInitialTableObjects,
  distanceBetween,
  evaluateTableSimulation,
  moveTableObject,
  pourFromBule,
  refillBule,
  segmentIntersectsCircle,
  stepTableSimulation,
} from './simulation';

test('cloth occlusion blocks direct candle light reaching an object behind it', () => {
  const objs = createInitialTableObjects();
  objs.vela = { ...objs.vela, x: 300, y: 400, active: true };
  objs.colher = { ...objs.colher, x: 600, y: 400 };
  objs.pano = { ...objs.pano, x: 300, y: 200 };

  const openSnap = evaluateTableSimulation(objs);
  assert.equal(openSnap.blockedFromCandle.colher, false);
  assert.ok(openSnap.directLight.colher > 0.4);

  objs.pano = { ...objs.pano, x: 450, y: 400 };
  const blockedSnap = evaluateTableSimulation(objs);
  assert.equal(blockedSnap.blockedFromCandle.colher, true);
  assert.equal(blockedSnap.directLight.colher, 0);
});

test('mirror reflects candle beam onto the plant when aligned', () => {
  const objs = createInitialTableObjects();
  objs.vela = { ...objs.vela, x: 350, y: 450, active: true };
  objs.espelho = { ...objs.espelho, x: 500, y: 300, angle: 90 };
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

test('pouring from bule conserves finite liquid, blends temperature, drains to empty, and refills on Bancada', () => {
  let objs = createInitialTableObjects();
  objs.bule = { ...objs.bule, fill: 0.5, heat: 1.0 };
  objs.xicara = { ...objs.xicara, fill: 0.2, heat: 0.4 };

  const firstPour = pourFromBule(objs, 'xicara');
  assert.equal(firstPour.poured, true);
  objs = firstPour.objects;
  // Exact conservation: 0.5 - 0.38 = 0.12 in bule, 0.2 + 0.38 = 0.58 in xicara
  assert.ok(Math.abs(objs.bule.fill - 0.12) < 0.01, `Expected bule fill ~0.12, got ${objs.bule.fill}`);
  assert.ok(Math.abs(objs.xicara.fill - 0.58) < 0.01, `Expected cup fill ~0.58, got ${objs.xicara.fill}`);
  // Blended temperature should sit between 0.4 and 1.0 (~0.793)
  assert.ok(objs.xicara.heat > 0.7 && objs.xicara.heat < 0.85);

  const secondPour = pourFromBule(objs, 'xicara');
  assert.equal(secondPour.poured, true);
  objs = secondPour.objects;
  assert.ok(objs.bule.fill < 0.01, `Expected bule empty after second pour, got ${objs.bule.fill}`);

  // Third pour must refuse because kettle is empty
  const emptyPour = pourFromBule(objs, 'xicara');
  assert.equal(emptyPour.poured, false);

  // Refilling restores full hot volume
  objs = refillBule(objs, 0.96);
  assert.equal(objs.bule.fill, 1);
  assert.equal(objs.bule.heat, 0.96);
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
  assert.ok(objs.planta.fill >= 0.5);

  // Step 4 seconds via 0.5s ticks (verifying zero lost time across substeps)
  for (let i = 0; i < 8; i++) {
    objs = stepTableSimulation(objs, 0.5, 0);
  }
  assert.ok(
    objs.planta.maturation >= 0.65,
    `Expected plant maturation >= 0.65 across 8x0.5s ticks, got ${objs.planta.maturation}`
  );
  const snap = evaluateTableSimulation(objs);
  assert.equal(snap.manifestations.manifestacao_floral.active, true);
});

test('temporal integration with 0.5s ticks matches fine 0.1s ticks without clipping dt loss', () => {
  const base = createInitialTableObjects();
  assert.equal(base.xicara.fill, 0, 'First cup must start empty before Bode serves it');
  assert.equal(base.xicara.heat, 0);
  base.vela.active = false;
  base.xicara.fill = 0.85;
  base.xicara.heat = 0.85;
  base.bule.heat = 0.9;

  const coarse = stepTableSimulation(base, 0.5, 0);
  let fine = base;
  for (let i = 0; i < 5; i++) {
    fine = stepTableSimulation(fine, 0.1, 0);
  }
  assert.ok(
    Math.abs(coarse.xicara.heat - fine.xicara.heat) < 0.002,
    `Expected 0.5s tick heat (${coarse.xicara.heat}) to match 5x0.1s (${fine.xicara.heat})`
  );
  assert.ok(
    coarse.bule.heat < base.bule.heat,
    'Expected bule heat to integrate ambient cooling too'
  );
});

test('moveTableObject prevents solid vessel overlap while allowing flat cloth and paper underneath', () => {
  let objs = createInitialTableObjects();
  const cup = objs.xicara;

  // Attempt to drop bule directly on top of xicara
  objs = moveTableObject(objs, 'bule', cup.x, cup.y);
  const sepDist = distanceBetween(objs.bule, objs.xicara);
  const minExpected = (objs.bule.radius + objs.xicara.radius) * 0.84;
  assert.ok(
    sepDist >= minExpected,
    `Expected solid vessels separated by >= ${minExpected}, got ${sepDist}`
  );

  // Flat parchment paper can still glide directly beneath spoon/cup
  objs = moveTableObject(objs, 'papel', objs.colher.x, objs.colher.y);
  assert.equal(objs.papel.x, objs.colher.x);
  assert.equal(objs.papel.y, objs.colher.y);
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

test('createCoffeeDrink preserves custom name and artisanal parameters genuinely alter physical/sensory properties', () => {
  const quick = createCoffeeDrink({
    grain: 'orvalho_vidro',
    aroma: 'cardamomo',
    method: 'sifao',
    customName: 'Noite de Latão',
  });
  assert.equal(quick.name, 'Noite de Latão');
  assert.equal(quick.resonanceTag, 'estrela');

  const fineSlow = createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    prepMode: 'artesanal',
    grindFineness: 90,
    pourRhythm: 92,
    aromaInfusion: true,
    customName: 'Extração Fina Lenta',
  });

  const coarseFast = createCoffeeDrink({
    grain: 'meia_noite',
    aroma: 'cedro_fumaca',
    method: 'bule_cobre',
    prepMode: 'artesanal',
    grindFineness: 18,
    pourRhythm: 20,
    aromaInfusion: false,
    customName: 'Extração Grossa Contínua',
  });

  assert.equal(fineSlow.prepMode, 'artesanal');
  assert.ok(
    fineSlow.steamStrength > coarseFast.steamStrength,
    `Expected fine+slow steamStrength (${fineSlow.steamStrength}) > coarse+fast (${coarseFast.steamStrength})`
  );
  assert.ok(
    fineSlow.initialHeat > coarseFast.initialHeat,
    `Expected fine+slow initialHeat (${fineSlow.initialHeat}) > coarse+fast (${coarseFast.initialHeat})`
  );
  assert.notEqual(fineSlow.bodyNote, coarseFast.bodyNote);
});
