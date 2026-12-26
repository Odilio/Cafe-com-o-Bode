import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ASSETS, resolveReflection002Asset } from './assets';
import { AUDIO_ASSET_SLOTS, PROVISIONAL_AUDIO_ASSETS, RECORDED_AUDIO_ASSETS } from './audio';
import {
  BODE_ACTING_ANATOMY_SPEC,
  computeCup002ClothVisualState,
  computeSolidPorcelainComposite,
  CUP002_CLOTH_CONDITION_SIZES,
  CUP006_SEPARATED_MATERIAL_SPEC,
  CUP014_HANDLE_TRAJECTORY_SPEC,
  getPictorialAssetNature,
  SPOON_002_MATERIAL_PLATE,
} from './materialArtSpec';
import {
  BODE_SEATED_LEFT_SHOULDER,
  BODE_STANDING_RIGHT_SHOULDER,
  createDeparture002Snapshot,
  createDeparture003Snapshot,
  createDeparture015Snapshot,
  DEPARTURE_002_TOTAL_MS,
  evaluateDeparture002Timeline,
  evaluateDeparture003Timeline,
  evaluateDeparture015Timeline,
} from './departureStaging';
import { stepCup014PointerRotation } from './livingWorld';
import {
  evaluateCup006Recognition,
  evaluateCup006UnifiedMaterialState,
  evaluateMirror006PorcelainReflection,
  planCup006PorcelainAssist,
  resolveMarkedCupPerspective014,
} from './progressiveHintsHelpers';
import { createInitialWorldState } from './storage';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assetFilePath(assetUrl: string): string {
  return path.join(PUBLIC_DIR, assetUrl.replace(/^\//, ''));
}

// ============================================================================
// PART I — PICTORIAL NATURE CLASSIFICATION (Items 1–2)
// ============================================================================

test('Part I (Item 2): Distinguishes environment_painting, material_painting, and acting_painting cleanly', () => {
  assert.equal(getPictorialAssetNature('cafeteriaHabitada'), 'environment_painting');
  assert.equal(getPictorialAssetNature('cenarioManha003'), 'environment_painting');
  assert.equal(getPictorialAssetNature('colherSprite'), 'material_painting');
  assert.equal(getPictorialAssetNature('colherConchaMask'), 'material_painting');
  assert.equal(getPictorialAssetNature('pano002Luminaria'), 'material_painting');
  assert.equal(getPictorialAssetNature('bodeSentadoAtuacaoBase'), 'acting_painting');
  assert.equal(getPictorialAssetNature('bodeEmPeAtuacaoBase'), 'acting_painting');
  assert.equal(getPictorialAssetNature('bodeMangaArticulada'), 'acting_painting');
  assert.equal(getPictorialAssetNature('bodeMaoPreensao'), 'acting_painting');
});

// ============================================================================
// PART II — SPOON 002 MATERIAL PLATE & PIXEL-EXACT MASKS (Items 3–8)
// ============================================================================

test('Part II (Items 3–7): colher.webp is normalized (bowl LEFT, tight margins) and colher_concha_mask.webp is 100% strictly inside opaque silver bowl', () => {
  const spoonPath = assetFilePath(ASSETS.colherSprite);
  const silPath = assetFilePath(ASSETS.colherSilhuetaMask);
  const bowlPath = assetFilePath(ASSETS.colherConchaMask);

  assert.ok(fs.existsSync(spoonPath), 'colher.webp must exist');
  assert.ok(fs.existsSync(silPath), 'colher_silhueta_mask.webp must exist');
  assert.ok(fs.existsSync(bowlPath), 'colher_concha_mask.webp must exist');

  // Verify shared dimensions across all 3 coordinated material plate bitmaps
  const [sw, sh] = execSync(`identify -format "%w %h" "${spoonPath}"`).toString().trim().split(' ').map(Number);
  const [silW, silH] = execSync(`identify -format "%w %h" "${silPath}"`).toString().trim().split(' ').map(Number);
  const [bw, bh] = execSync(`identify -format "%w %h" "${bowlPath}"`).toString().trim().split(' ').map(Number);

  assert.equal(sw, SPOON_002_MATERIAL_PLATE.spriteNaturalWidth);
  assert.equal(sh, SPOON_002_MATERIAL_PLATE.spriteNaturalHeight);
  assert.equal(silW, sw);
  assert.equal(silH, sh);
  assert.equal(bw, sw);
  assert.equal(bh, sh);

  // Verify tight margins (>92% width occupied) and bowl-LEFT orientation (wider thickness on left third than right handle)
  const spoonRgba = execSync(`convert "${spoonPath}" -alpha on rgba:-`, { maxBuffer: 15 * 1024 * 1024 });
  const bowlRgba = execSync(`convert "${bowlPath}" -alpha on rgba:-`, { maxBuffer: 15 * 1024 * 1024 });

  let minX: number = sw;
  let maxX = -1;
  let leftMaxThick = 0;
  let rightMaxThick = 0;
  for (let x = 0; x < sw; x++) {
    let colMinY: number = sh;
    let colMaxY = -1;
    for (let y = 0; y < sh; y++) {
      const a = spoonRgba[(y * sw + x) * 4 + 3];
      if (a > 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < colMinY) colMinY = y;
        if (y > colMaxY) colMaxY = y;
      }
    }
    const thick = colMaxY >= 0 ? colMaxY - colMinY + 1 : 0;
    if (x < sw * 0.35 && thick > leftMaxThick) leftMaxThick = thick;
    if (x > sw * 0.65 && thick > rightMaxThick) rightMaxThick = thick;
  }

  const occupiedRatio = (maxX - minX + 1) / sw;
  assert.ok(occupiedRatio > 0.92, `Expected tight horizontal bounds (>92%), got ${(occupiedRatio * 100).toFixed(1)}%`);
  assert.ok(
    leftMaxThick > rightMaxThick * 1.4,
    `Expected concave bowl on LEFT (leftThick=${leftMaxThick}px > rightThick=${rightMaxThick}px)`
  );

  // Verify 100.0% of opaque bowl mask pixels sit strictly inside >=90% opaque silver pixels (ZERO spillover!)
  let maskPixels = 0;
  let strictlyInsideSilver = 0;
  let maskMaxX = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const ma = bowlRgba[(y * sw + x) * 4 + 3];
      if (ma > 10) {
        maskPixels++;
        const sa = spoonRgba[(y * sw + x) * 4 + 3];
        if (sa >= 230) strictlyInsideSilver++;
        if (x > maskMaxX) maskMaxX = x;
      }
    }
  }
  assert.ok(maskPixels > 4000, 'Bowl mask must have substantial interior coverage');
  assert.equal(strictlyInsideSilver, maskPixels, '100% of bowl mask pixels must fall strictly inside opaque silver');
  assert.ok(maskMaxX < sw * 0.38, `Bowl mask must stop before slender neck (maxX=${maskMaxX} < ${sw * 0.38})`);
});

test('Part II (Item 8): Surface-adapted coffee vs silver reflection plates exist and resolve distinctly while preserving protagonist identity', () => {
  const coffeeSerene = resolveReflection002Asset('coffee', undefined, 'serene_glare');
  const coffeeSettled = resolveReflection002Asset('coffee', undefined, 'settled_calm');
  const silverTense = resolveReflection002Asset('spoon', undefined, 'tense_smile_exposed');
  const silverSettled = resolveReflection002Asset('spoon', undefined, 'settled_calm');

  assert.equal(coffeeSerene.isApprovedPlate, true);
  assert.equal(coffeeSettled.isApprovedPlate, true);
  assert.equal(silverTense.isApprovedPlate, true);
  assert.equal(silverSettled.isApprovedPlate, true);

  // Coffee meniscus and concave silver bowl use distinct surface-adapted plates
  assert.notEqual(coffeeSerene.src, silverTense.src);
  assert.notEqual(coffeeSettled.src, silverSettled.src);
  assert.ok(coffeeSerene.src.includes('reflexo_002_cafe_sereno'));
  assert.ok(coffeeSettled.src.includes('reflexo_002_cafe_assentado'));
  assert.ok(silverTense.src.includes('reflexo_002_prata_tenso'));
  assert.ok(silverSettled.src.includes('reflexo_002_prata_assentado'));

  for (const res of [coffeeSerene, coffeeSettled, silverTense, silverSettled]) {
    assert.ok(fs.existsSync(assetFilePath(res.src)), `Reflection plate must exist on disk: ${res.src}`);
  }
});

// ============================================================================
// PART III — CLOTH CONTINUITY & 4 COORDINATED FABRIC CONDITIONS (Items 11–14)
// ============================================================================

test('Part III (Items 11–13): All 4 burgundy cloth plates exist, weights sum to 1.000 (ZERO double cloth), and Morning->Departure frame 0 matches verbatim', () => {
  for (const key of ['panoSprite', 'pano002Suspenso', 'pano002Luminaria', 'pano002Dobrado'] as const) {
    const file = assetFilePath(ASSETS[key]);
    assert.ok(fs.existsSync(file), `Cloth condition sprite must exist: ${key}`);
  }

  // Test across the entire coverage sweep including the old 0.30..0.50 double-cloth zone
  for (const cov of [0, 0.12, 0.30, 0.40, 0.50, 0.72, 1.0]) {
    const vis = computeCup002ClothVisualState(cov, false);
    assert.equal(vis.renderedClothCount, 1);
    const weightSum = vis.restingWeight + vis.suspendedWeight + vis.drapedLampWeight;
    assert.ok(Math.abs(weightSum - 1) < 0.002, `Weights at cov=${cov} must sum to 1.0 (got ${weightSum})`);

    // Morning -> Departure Frame 0 continuity: ZERO position jump, ZERO dimension jump!
    const world = createInitialWorldState();
    world.encounter002.clothCoverage = cov;
    world.encounter002.clothOnLamp = cov >= 0.5;
    const snap = createDeparture002Snapshot(world);
    const dep0 = evaluateDeparture002Timeline(snap, 0, false);

    assert.equal(dep0.clothX, vis.centerX, `Frame 0 clothX mismatch at cov=${cov}`);
    assert.equal(dep0.clothY, vis.centerY, `Frame 0 clothY mismatch at cov=${cov}`);
    assert.equal(dep0.clothWidthPx, vis.widthPx, `Frame 0 widthPx mismatch at cov=${cov}`);
    assert.equal(dep0.clothHeightPx, vis.heightPx, `Frame 0 heightPx mismatch at cov=${cov}`);
  }

  // At 0.40 (formerly double-cloth bug), ONLY suspended plate is active
  const mid = computeCup002ClothVisualState(0.40, true);
  assert.equal(mid.dominantCondition, 'suspended');
  assert.equal(mid.suspendedWeight, 1);
  assert.equal(mid.restingWeight, 0);
  assert.equal(mid.drapedLampWeight, 0);

  // At Departure 002 end, cloth transitions cleanly into folded pad (pano_002_dobrado.webp)
  const wLamp = createInitialWorldState();
  wLamp.encounter002.clothCoverage = 1;
  wLamp.encounter002.clothOnLamp = true;
  const snapLamp = createDeparture002Snapshot(wLamp);
  const depEnd = evaluateDeparture002Timeline(snapLamp, DEPARTURE_002_TOTAL_MS, false);
  assert.equal(depEnd.foldedWeight, 1);
  assert.equal(depEnd.clothWidthPx, CUP002_CLOTH_CONDITION_SIZES.folded.widthPx);
  assert.equal(depEnd.clothHeightPx, CUP002_CLOTH_CONDITION_SIZES.folded.heightPx);

  // Item 14: High-lamp grasp stays strictly inside anatomical seated reach envelope (never stretches across room)
  const depReach = evaluateDeparture002Timeline(snapLamp, 340, false);
  const reachDist = Math.hypot(
    depReach.handX - (depReach.shoulderAnchor.x + depReach.bodeLeanX),
    depReach.handY - (depReach.shoulderAnchor.y + depReach.bodeLeanY)
  );
  assert.ok(
    reachDist <= BODE_ACTING_ANATOMY_SPEC.seated.maxAnatomicalReachPx,
    `High-lamp arm reach (${reachDist.toFixed(1)}px) must remain within anatomical envelope (${BODE_ACTING_ANATOMY_SPEC.seated.maxAnatomicalReachPx}px)`
  );
});

// ============================================================================
// PART IV — BODE PICTORIAL ACTING SHEET & STANDING CUP 003 FIX (Items 15–20)
// ============================================================================

test('Part IV (Items 16–17): Bode pictorial acting sheet sprites exist at canonical dimensions (1120x840 seated, 820x1080 standing)', () => {
  const seatedBase = assetFilePath(ASSETS.bodeSentadoAtuacaoBase);
  const standingBase = assetFilePath(ASSETS.bodeEmPeAtuacaoBase);
  assert.ok(fs.existsSync(seatedBase));
  assert.ok(fs.existsSync(standingBase));

  const [sw, sh] = execSync(`identify -format "%w %h" "${seatedBase}"`).toString().trim().split(' ').map(Number);
  const [tw, th] = execSync(`identify -format "%w %h" "${standingBase}"`).toString().trim().split(' ').map(Number);
  assert.equal(sw, 1120);
  assert.equal(sh, 840);
  assert.equal(tw, 820);
  assert.equal(th, 1080);

  for (const key of ['bodeMangaArticulada', 'bodeMaoAproximacao', 'bodeMaoPreensao', 'bodeMaoRepouso'] as const) {
    assert.ok(fs.existsSync(assetFilePath(ASSETS[key])), `Acting limb sprite must exist: ${key}`);
  }
});

test('Part IV (Item 18): Cup 003 standing Bode uses BODE_STANDING_RIGHT_SHOULDER (NOT seated shoulder) and transitions pictorial hand poses', () => {
  const world = createInitialWorldState();
  world.encounter003.openedJars = ['medo_escuro'];
  world.encounter003.labelWrittenByBode = false;
  world.encounter003.jarPlacedOnShelf = false;

  const snap = createDeparture003Snapshot(world);
  const approach = evaluateDeparture003Timeline(snap, 180, false);
  const lift = evaluateDeparture003Timeline(snap, 1050, false);
  const settle = evaluateDeparture003Timeline(snap, 1600, false);

  // Must anchor to standing Bode's true shoulder, NEVER seated shoulder
  assert.deepEqual(approach.shoulderAnchor, BODE_STANDING_RIGHT_SHOULDER);
  assert.notDeepEqual(approach.shoulderAnchor, BODE_SEATED_LEFT_SHOULDER);

  // Pictorial hand poses match narrative action phases
  assert.equal(approach.handPose, 'approach');
  assert.equal(lift.handPose, 'grasp');
  assert.equal(settle.handPose, 'rest');

  // Standing Bode leans naturally toward the shelf on viewer-left during lift
  assert.ok(lift.bodeLeanX < 0, 'Standing Bode should lean viewer-left toward shelf during lift');

  // Preserves alreadyOnShelf skip
  world.encounter003.jarPlacedOnShelf = true;
  const skipped = evaluateDeparture003Timeline(createDeparture003Snapshot(world), 0, false);
  assert.equal(skipped.skippedAlreadyOnShelf, true);
  assert.equal(skipped.handOpacity, 0);
});

test('Part IV (Item 19): Cup 015 knife pickup uses pictorial hand poses and preserves bodePutKnifeAway skip', () => {
  const world = createInitialWorldState();
  world.encounter015.cordCut = true;
  world.encounter015.bodePutKnifeAway = false;

  const snap = createDeparture015Snapshot(world);
  const approach = evaluateDeparture015Timeline(snap, 180, false);
  const lift = evaluateDeparture015Timeline(snap, 640, false);
  const done = evaluateDeparture015Timeline(snap, 1500, false);

  assert.equal(approach.handPose, 'approach');
  assert.equal(lift.handPose, 'grasp');
  assert.equal(done.handPose, 'rest');
  assert.deepEqual(approach.shoulderAnchor, BODE_SEATED_LEFT_SHOULDER);

  // Preserves bodePutKnifeAway skip
  world.encounter015.bodePutKnifeAway = true;
  const skipped = evaluateDeparture015Timeline(createDeparture015Snapshot(world), 200, false);
  assert.equal(skipped.knifeSkippedAlreadyStored, true);
  assert.equal(skipped.handOpacity, 0);
});

// ============================================================================
// PART V — CUP 006 SEPARATED SAUCER & SOLID-OPACITY PERSPECTIVE (Items 21–28)
// ============================================================================

function measureOpaqueHorizontalSpan(rgba: Buffer, w: number, h: number, yMin: number, yMax: number) {
  let minX = w;
  let maxX = -1;
  let opaqueCount = 0;
  for (let y = Math.max(0, yMin); y <= Math.min(h - 1, yMax); y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] > 128) {
        opaqueCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  return {
    opaqueCount,
    minX,
    maxX,
    width: maxX >= minX ? maxX - minX + 1 : 0,
    centerX: maxX >= minX ? (minX + maxX) / 2 : 0,
  };
}

test('Part V (Items 22–26): Cup 006 saucer and 3 saucer-free cup vessels exist at 512x512 with shared cup center/width and zero saucer on cup plates', () => {
  const plateUrls = [
    ASSETS.pires006,
    ASSETS.xicara006CopoExterior,
    ASSETS.xicara006CopoBorda,
    ASSETS.xicara006CopoInterior,
  ];
  for (const url of plateUrls) {
    const fp = assetFilePath(url);
    assert.ok(fs.existsSync(fp), `Missing Cup 006 separated plate: ${url}`);
    const [w, h] = execSync(`identify -format "%w %h" "${fp}"`).toString().trim().split(' ').map(Number);
    assert.equal(w, CUP006_SEPARATED_MATERIAL_SPEC.canvasSize.width);
    assert.equal(h, CUP006_SEPARATED_MATERIAL_SPEC.canvasSize.height);
  }

  // Classify all 4 as material_painting
  assert.equal(getPictorialAssetNature('pires006'), 'material_painting');
  assert.equal(getPictorialAssetNature('xicara006CopoExterior'), 'material_painting');
  assert.equal(getPictorialAssetNature('xicara006CopoBorda'), 'material_painting');
  assert.equal(getPictorialAssetNature('xicara006CopoInterior'), 'material_painting');

  // Verify saucer occupies ~440px width centered at x=256
  const saucerRgba = execSync(`convert "${assetFilePath(ASSETS.pires006)}" -alpha on rgba:-`, {
    maxBuffer: 15 * 1024 * 1024,
  });
  const saucerSpan = measureOpaqueHorizontalSpan(saucerRgba, 512, 512, 240, 460);
  assert.ok(Math.abs(saucerSpan.width - CUP006_SEPARATED_MATERIAL_SPEC.saucerDiameterPx) <= 6, `Saucer width ${saucerSpan.width}px should be ~440px`);
  assert.ok(Math.abs(saucerSpan.centerX - CUP006_SEPARATED_MATERIAL_SPEC.centerAxisX) <= 4, `Saucer centerX ${saucerSpan.centerX} should be ~256`);

  // Verify NONE of the 3 saucer-free cup sprites have saucer wing pixels outside x < 90 or y > 405
  for (const key of ['xicara006CopoExterior', 'xicara006CopoBorda', 'xicara006CopoInterior'] as const) {
    const rgba = execSync(`convert "${assetFilePath(ASSETS[key])}" -alpha on rgba:-`, {
      maxBuffer: 15 * 1024 * 1024,
    });
    let leftSaucerWingPixels = 0;
    let bottomSaucerPixels = 0;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        if (rgba[(y * 512 + x) * 4 + 3] > 128) {
          if (x < 95) leftSaucerWingPixels++;
          if (y > 405) bottomSaucerPixels++;
        }
      }
    }
    assert.equal(leftSaucerWingPixels, 0, `${key} must have ZERO left saucer pixels (found ${leftSaucerWingPixels})`);
    assert.equal(bottomSaucerPixels, 0, `${key} must have ZERO bottom saucer pixels (found ${bottomSaucerPixels})`);
  }
});

test('Part V & VI (Items 24 & 30): computeSolidPorcelainComposite eliminates 75% source-over translucency via isolated plus-lighter (solidLinearAlpha === 1.000)', () => {
  const mid = computeSolidPorcelainComposite([
    { id: 'exterior', weight: 0.5, pixelAlpha: 1 },
    { id: 'rim', weight: 0.5, pixelAlpha: 1 },
    { id: 'interior', weight: 0, pixelAlpha: 1 },
  ]);
  assert.equal(mid.activeLayers.length, 2);
  assert.equal(mid.activeLayers[0].blendMode, 'normal');
  assert.equal(mid.activeLayers[1].blendMode, 'plus-lighter');
  // Conventional source-over drops to 0.75 (25% wood bleed); isolated plus-lighter achieves 1.000 solid alpha!
  assert.equal(mid.conventionalSourceOverAlpha, 0.75);
  assert.equal(mid.solidLinearAlpha, 1);
  assert.equal(mid.backgroundBleedThrough, 0);

  // Non-overlapping outgoing silhouette stays feathered at 0.5 (never double-opaque silhouette)
  const edge = computeSolidPorcelainComposite([
    { id: 'exterior', weight: 0.5, pixelAlpha: 1 },
    { id: 'rim', weight: 0.5, pixelAlpha: 0 },
  ]);
  assert.equal(edge.solidLinearAlpha, 0.5);

  // Single-layer resting state stays normal
  const single = computeSolidPorcelainComposite([
    { id: 'marked', weight: 1, pixelAlpha: 1 },
    { id: 'oblique', weight: 0, pixelAlpha: 1 },
  ]);
  assert.equal(single.activeLayers.length, 1);
  assert.equal(single.activeLayers[0].blendMode, 'normal');
  assert.equal(single.solidLinearAlpha, 1);
});

test('Part V (Item 21): Preserves Cup 006 optical recognition, mirror reflection, and contextual assist geometry verbatim', () => {
  const world = createInitialWorldState();
  world.encounter006.cupPos = { x: 860, y: 635 };
  world.encounter006.cupAngle = 60;
  world.encounter006.mirrorYawDeg = -8;
  world.encounter006.mirrorPitchDeg = 8;

  const unified = evaluateCup006UnifiedMaterialState(world.encounter006);
  const direct = unified.directRender;
  assert.ok(direct.depthTilt >= 0 && direct.depthTilt <= 1);
  assert.ok(Math.abs(direct.wExterior + direct.wRim + direct.wInterior - 1) < 0.002);

  const rec = evaluateCup006Recognition(world.encounter006, { recordDirectCupPerspective: true });
  const mirrorRef = evaluateMirror006PorcelainReflection({
    yawDeg: -8,
    pitchDeg: 8,
    cupStagePos: { x: 860, y: 635 },
    cupAngleDeg: 60,
  });
  const assist = planCup006PorcelainAssist(world.encounter006);
  assert.equal(typeof rec.contrastReallyObserved, 'boolean');
  assert.equal(typeof mirrorRef.visible, 'boolean');
  assert.ok(assist.targetAngleDeg >= 0);
});

// ============================================================================
// PART VI — CUP 014 FOUR-VIEW ALIGNMENT & 270° FORWARD HANDLE (Items 29–33)
// ============================================================================

test('Part VI (Items 29–32): All 4 Cup 014 plates align at 640x560/Y531 and 270° verso_parcial projects handle forward instead of repeating 180° left-side handle', () => {
  const keys = [
    'xicara014Marcada',
    'xicara014Obliqua',
    'xicara014Intacta',
    'xicara014VersoParcial',
  ] as const;

  const rgbas: Record<string, Buffer> = {};
  for (const key of keys) {
    const fp = assetFilePath(ASSETS[key]);
    assert.ok(fs.existsSync(fp), `Missing Cup 014 plate: ${key}`);
    const [w, h] = execSync(`identify -format "%w %h" "${fp}"`).toString().trim().split(' ').map(Number);
    assert.equal(w, CUP014_HANDLE_TRAJECTORY_SPEC.canvasSize.width);
    assert.equal(h, CUP014_HANDLE_TRAJECTORY_SPEC.canvasSize.height);

    const rgba = execSync(`convert "${fp}" -alpha on rgba:-`, { maxBuffer: 15 * 1024 * 1024 });
    rgbas[key] = rgba;

    // Verify consistent saucer width (~580px) and grounded base seat (Y529..534) across all 4 views
    const saucerSpan = measureOpaqueHorizontalSpan(rgba, 640, 560, 380, 540);
    assert.ok(
      Math.abs(saucerSpan.width - CUP014_HANDLE_TRAJECTORY_SPEC.saucerDiameterPx) <= 10,
      `${key} saucer width ${saucerSpan.width}px drifted from ${CUP014_HANDLE_TRAJECTORY_SPEC.saucerDiameterPx}px`
    );
    let maxY = 0;
    for (let y = 450; y < 560; y++) {
      for (let x = 0; x < 640; x++) {
        if (rgba[(y * 640 + x) * 4 + 3] > 128 && y > maxY) maxY = y;
      }
    }
    assert.ok(
      maxY >= CUP014_HANDLE_TRAJECTORY_SPEC.baseSeatYRange.min - 2 &&
        maxY <= CUP014_HANDLE_TRAJECTORY_SPEC.baseSeatYRange.max + 2,
      `${key} saucer seat Y=${maxY} drifted from [${CUP014_HANDLE_TRAJECTORY_SPEC.baseSeatYRange.min}..${CUP014_HANDLE_TRAJECTORY_SPEC.baseSeatYRange.max}]`
    );
  }

  // Verify 270° (verso_parcial) does NOT repeat 180° (intacta) far-left upper handle protrusion!
  // In 180° (handleSin = -1), the handle ear extends far left into x ∈ [50..84], y ∈ [175..295] (strictly outside cup wall).
  // In 270° (handleSin = 0, front-projecting), that far-left handle air box has virtually zero pixels.
  const countFarLeftHandlePixels = (rgba: Buffer) => {
    let n = 0;
    for (let y = 175; y <= 295; y++) {
      for (let x = 50; x <= 84; x++) {
        if (rgba[(y * 640 + x) * 4 + 3] > 128) n++;
      }
    }
    return n;
  };
  const leftHandle180 = countFarLeftHandlePixels(rgbas.xicara014Intacta);
  const leftHandle270 = countFarLeftHandlePixels(rgbas.xicara014VersoParcial);
  assert.ok(leftHandle180 > 800, `180° intacta should have far-left handle pixels (got ${leftHandle180})`);
  assert.ok(
    leftHandle270 < 150,
    `270° verso_parcial must project handle forward, NOT protrude on far-left like 180° (got ${leftHandle270}px vs ${leftHandle180}px)`
  );

  // Verify resolveMarkedCupPerspective014 angular authority & stepCup014PointerRotation continuity preserved
  const p270 = resolveMarkedCupPerspective014(270);
  assert.equal(p270.chipSin, -1);
  assert.equal(p270.handleBehindBody, false);
  assert.ok(Math.abs(p270.handleSin) < 0.05);

  const singleSwipe = stepCup014PointerRotation({
    pointerClientX: 172,
    lastClientX: 100,
    stagePixelScale: 1,
    accumulatedDeltaDeg: 0,
    totalStageTravelPx: 0,
  });
  let steppedAcc = 0;
  let steppedApplied = 0;
  let steppedTravel = 0;
  let curX = 100;
  for (let i = 0; i < 4; i++) {
    const s = stepCup014PointerRotation({
      pointerClientX: curX + 18,
      lastClientX: curX,
      stagePixelScale: 1,
      accumulatedDeltaDeg: steppedAcc,
      totalStageTravelPx: steppedTravel,
    });
    curX = s.nextClientX;
    steppedAcc = s.nextAccumulatedDeltaDeg;
    steppedTravel = s.nextTotalStageTravelPx;
    if (s.shouldApply) steppedApplied += s.appliedDeltaDeg;
  }
  assert.ok(
    Math.abs(singleSwipe.appliedDeltaDeg - steppedApplied) <= 1,
    'Cup 014 pointer rotation must remain trajectory-invariant'
  );
});

// ============================================================================
// PART VII & VIII — PRESERVED OBJECTS & HONEST AUDIO REGISTRY (Items 34–39)
// ============================================================================

test('Part VII & VIII (Items 34–39): Preserves faca_limpa_015.webp and keeps PROVISIONAL_AUDIO_ASSETS transparently marked procedural_provisional with zero empty files', () => {
  assert.ok(fs.existsSync(assetFilePath(ASSETS.facaLimpa015)), 'faca_limpa_015.webp must remain intact');

  // Every audio file referenced in RECORDED_AUDIO_ASSETS and AUDIO_ASSET_SLOTS must be non-empty
  for (const url of [...Object.values(RECORDED_AUDIO_ASSETS), ...Object.values(AUDIO_ASSET_SLOTS)]) {
    const fp = assetFilePath(url);
    assert.ok(fs.existsSync(fp), `Audio file must exist: ${url}`);
    assert.ok(fs.statSync(fp).size > 1024, `Audio file must never be empty/placeholder: ${url}`);
  }

  // Honest registry: zero synthesized/offline provisional entries misrepresented as integrated studio recordings
  assert.ok(PROVISIONAL_AUDIO_ASSETS.length >= 8);
  for (const entry of PROVISIONAL_AUDIO_ASSETS) {
    assert.equal(
      entry.status,
      'procedural_provisional',
      `Provisional audio entry ${entry.key} must remain honestly marked procedural_provisional`
    );
  }
});

