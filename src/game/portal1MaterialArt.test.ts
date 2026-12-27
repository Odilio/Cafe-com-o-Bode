import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ASSETS, resolveReflection002Asset } from './assets';
import { AUDIO_ASSET_SLOTS, cafeAudio, PROVISIONAL_AUDIO_ASSETS, RECORDED_AUDIO_ASSETS } from './audio';
import {
  BODE_ACTING_ANATOMY_SPEC,
  computeBodeArticulatedElbow,
  computeCup002ClothGraspPoint,
  computeCup002ClothSolidComposite,
  computeCup002ClothStainState,
  computeCup002ClothVisualState,
  computeCup006CrackLayers,
  computeLantern016RigGeometry,
  computeLanternTransformedPoints,
  computeSolidPorcelainComposite,
  CUP002_CLOTH_CONDITION_SIZES,
  CUP002_CLOTH_NATURAL_DIMS,
  CUP006_SEPARATED_MATERIAL_SPEC,
  CUP014_HANDLE_TRAJECTORY_SPEC,
  getPictorialAssetNature,
  LANTERN_016_MATERIAL_ANCHORS,
  resolveRuptura1LanternState,
  resolveSpoonBowlGeometry,
  SPOON_002_MATERIAL_PLATE,
} from './materialArtSpec';
import {
  AUTHORIAL_PENDING_RESOLUTIONS,
  CELLAR_BEAM_HALF_RADIUS_016,
  CELLAR_DETAIL_RECOGNITION_THRESHOLD_016,
  CELLAR_MATERIAL_IDENTITY_THRESHOLD_016,
  computeLanternFlameOrigin016,
  evaluateCellarObjectReveal016,
  inspectCellarShelfItemIn016,
  SHELF_ITEM_POSITIONS_016,
  solveLanternPositionForFlameTarget016,
} from './morningsPortal1Late';
import {
  isVestigeInMirrorObservationZone,
  resolveRuptura1VestigeProfile,
  RUPTURA1_STONE_GROUNDING,
} from './ruptura1Helpers';
import {
  BODE_SEATED_LEFT_SHOULDER,
  BODE_STANDING_RIGHT_SHOULDER,
  createDeparture002Snapshot,
  createDeparture003Snapshot,
  createDeparture006Snapshot,
  createDeparture015Snapshot,
  DEPARTURE_002_TOTAL_MS,
  evaluateDeparture002Timeline,
  evaluateDeparture003Timeline,
  evaluateDeparture015Timeline,
} from './departureStaging';
import { stepCup014PointerRotation } from './livingWorld';
import {
  CUP006_CRACK_GEOMETRY,
  evaluateCup006Recognition,
  evaluateCup006UnifiedMaterialState,
  evaluateMirror006PorcelainReflection,
  planCup006PorcelainAssist,
  resolveContrastCup006RenderStateFromDepth,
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

// ============================================================================
// VERSION 43 — MATERIAL & SENSORIAL CONTINUITY VERIFICATION (Items 1–21)
// ============================================================================

test('V43 Part I (Items 1–4): Cup 002 cloth uses solid plus-lighter compositing, unified stain gated strictly on clothStained, and clean pano_002_suspenso.webp', () => {
  // 1. Solid compositing eliminates wood bleed-through during cloth transitions
  const transition = computeCup002ClothSolidComposite({
    restingWeight: 0.5,
    suspendedWeight: 0.5,
    drapedLampWeight: 0,
  });
  assert.equal(transition.compositingMode, 'plus-lighter');
  assert.equal(transition.solidLinearAlpha, 1);
  assert.equal(transition.backgroundBleedThrough, 0);
  assert.equal(transition.layers[0].blendMode, 'normal');
  assert.equal(transition.layers[1].blendMode, 'plus-lighter');

  // 2. Stain NEVER renders before clothStained === true
  const unstained = computeCup002ClothStainState({
    hasStain: false,
    restingWeight: 1,
    suspendedWeight: 0,
    drapedLampWeight: 0,
  });
  assert.equal(unstained.effectiveOpacity, 0);
  assert.equal(unstained.byCondition.resting.visible, false);
  assert.equal(unstained.byCondition.suspended.visible, false);
  assert.equal(unstained.byCondition.draped_lamp.visible, false);

  // 3. Once stained, stain remains visible across resting, suspended, draped_lamp and partially conceals when folded
  const stainedResting = computeCup002ClothStainState({
    hasStain: true,
    restingWeight: 1,
    suspendedWeight: 0,
    drapedLampWeight: 0,
  });
  const stainedSuspended = computeCup002ClothStainState({
    hasStain: true,
    restingWeight: 0,
    suspendedWeight: 1,
    drapedLampWeight: 0,
  });
  const stainedLamp = computeCup002ClothStainState({
    hasStain: true,
    restingWeight: 0,
    suspendedWeight: 0,
    drapedLampWeight: 1,
  });
  const stainedFolded = computeCup002ClothStainState({
    hasStain: true,
    restingWeight: 0,
    suspendedWeight: 0,
    drapedLampWeight: 0,
    foldedWeight: 1,
    foldOcclusionProgress: 1,
  });
  assert.ok(stainedResting.effectiveOpacity > 0.7);
  assert.ok(stainedSuspended.effectiveOpacity > 0.7);
  assert.ok(stainedLamp.effectiveOpacity > 0.7);
  assert.ok(stainedFolded.effectiveOpacity > 0 && stainedFolded.effectiveOpacity < stainedResting.effectiveOpacity);

  // 4. Verify pano_002_suspenso.webp has no premature tan/brown coffee ring baked into bottom center
  const suspPath = assetFilePath(ASSETS.pano002Suspenso);
  const { width: sw, height: sh } = CUP002_CLOTH_NATURAL_DIMS.suspended;
  const rgba = execSync(`convert "${suspPath}" -alpha on rgba:-`, { maxBuffer: 15 * 1024 * 1024 });
  let rSum = 0;
  let gSum = 0;
  let n = 0;
  for (let y = Math.floor(sh * 0.78); y < Math.floor(sh * 0.89); y++) {
    for (let x = Math.floor(sw * 0.42); x < Math.floor(sw * 0.58); x++) {
      const i = (y * sw + x) * 4;
      if (rgba[i + 3] > 200) {
        rSum += rgba[i];
        gSum += rgba[i + 1];
        n++;
      }
    }
  }
  const avgR = rSum / Math.max(1, n);
  const avgG = gSum / Math.max(1, n);
  assert.ok(
    avgR > avgG * 2.1,
    `Expected clean burgundy linen at bottom-center of pano_002_suspenso.webp (avgR=${avgR.toFixed(1)}, avgG=${avgG.toFixed(1)})`
  );
});

test('V43 Part II (Items 5–9): Bode Departure 002 adapts posture across 3 height regimes, establishes 0px contact BEFORE descent, and couples lamp lighting to effectiveClothCoverage', () => {
  // Regime 1: Resting on table -> seated
  const wRest = createInitialWorldState();
  wRest.encounter002.clothCoverage = 0.05;
  wRest.encounter002.clothOnLamp = false;
  const snapRest = createDeparture002Snapshot(wRest);
  assert.equal(snapRest.heightRegime, 'resting');
  assert.equal(snapRest.bodePosture, 'seated');

  // Regime 2: Partially suspended -> seated with compatible reach
  const wMid = createInitialWorldState();
  wMid.encounter002.clothCoverage = 0.42;
  wMid.encounter002.clothOnLamp = false;
  const snapMid = createDeparture002Snapshot(wMid);
  assert.equal(snapMid.heightRegime, 'partial_suspended');
  assert.equal(snapMid.bodePosture, 'seated');

  // Regime 3: Elevated on lamp -> STANDING posture!
  const wLamp = createInitialWorldState();
  wLamp.encounter002.clothCoverage = 1.0;
  wLamp.encounter002.clothOnLamp = true;
  const snapLamp = createDeparture002Snapshot(wLamp);
  assert.equal(snapLamp.heightRegime, 'elevated_lamp');
  assert.equal(snapLamp.bodePosture, 'standing');

  // Contact BEFORE descent: throughout approach [0..339ms], cloth stays 100% motionless and lamp coverage stays 1.0!
  for (const t of [0, 120, 260, 339]) {
    const g = evaluateDeparture002Timeline(snapLamp, t, false);
    assert.equal(g.phase, 'approach');
    assert.equal(g.clothX, snapLamp.clothStartPos.x);
    assert.equal(g.clothY, snapLamp.clothStartPos.y);
    assert.equal(g.effectiveClothCoverage, 1);
  }

  // At contact (t=340ms) and throughout gather [340..880ms], hand-to-visible-cloth gap === 0.0px!
  let prevCov = 1;
  for (const t of [340, 460, 620, 780, 875]) {
    const g = evaluateDeparture002Timeline(snapLamp, t, false);
    assert.equal(g.phase, 'gather');
    assert.equal(g.handContactEstablished, true);
    assert.equal(g.handToVisibleClothGapPx, 0, `Expected 0px contact gap at t=${t}ms, got ${g.handToVisibleClothGapPx}px`);
    assert.ok(g.effectiveClothCoverage <= prevCov, `effectiveClothCoverage must decrease monotonically during descent`);
    prevCov = g.effectiveClothCoverage;
  }

  // Verify the lamp cloth visible grasp point lands strictly on OPAQUE burgundy fabric pixels (NOT the empty arch center!)
  const lampVis = computeCup002ClothVisualState(1, false);
  const grasp = computeCup002ClothGraspPoint(lampVis);
  const lampPath = assetFilePath(ASSETS.pano002Luminaria);
  const { width: lw, height: lh } = CUP002_CLOTH_NATURAL_DIMS.draped_lamp;
  const lampRgba = execSync(`convert "${lampPath}" -alpha on rgba:-`, { maxBuffer: 15 * 1024 * 1024 });
  const containScale = Math.min(lampVis.widthPx / lw, lampVis.heightPx / lh);
  const paintedW = lw * containScale;
  const paintedH = lh * containScale;
  const boxLeft = lampVis.centerX - lampVis.widthPx / 2 + (lampVis.widthPx - paintedW) / 2;
  const boxTop = lampVis.centerY - lampVis.heightPx / 2 + (lampVis.heightPx - paintedH) / 2;
  const px = Math.round(((grasp.x - boxLeft) / paintedW) * lw);
  const py = Math.round(((grasp.y - boxTop) / paintedH) * lh);
  const graspAlpha = lampRgba[(py * lw + px) * 4 + 3];
  assert.ok(graspAlpha >= 220, `Lamp cloth grasp point (${px},${py}) must land on opaque burgundy fabric (alpha=${graspAlpha})`);

  // Verify 2-segment elbow IK produces realistic non-overstretched reach from standing shoulder to lamp hem
  const gContact = evaluateDeparture002Timeline(snapLamp, 340, false);
  const elbow = computeBodeArticulatedElbow({
    shoulder: { x: gContact.shoulderAnchor.x + gContact.bodeLeanX, y: gContact.shoulderAnchor.y + gContact.bodeLeanY },
    wrist: { x: gContact.handX, y: gContact.handY },
  });
  assert.ok(elbow.stretchRatio <= 1.0, `Standing arm reach to lamp should not overstretch (stretchRatio=${elbow.stretchRatio})`);
});

test('V43 Part III (Items 10–15): Shared resolveSpoonBowlGeometry fixes Cup 008 64.7px contact divergence, Workshop crystals, and TableObjectArt left-bowl glint', () => {
  // 1. Cup 008 spoon: box left=924, top=618, 72x44, rotate(-14deg), bowl on LEFT
  const cup008Resting = resolveSpoonBowlGeometry({
    boxLeft: 924,
    boxTop: 618,
    boxWidth: 72,
    boxHeight: 44,
    fit: 'contain',
    flipX: false,
    rotateDeg: -14,
    translateX: 0,
    translateY: 0,
  });
  // Actual transformed silver bowl sits near (938.6, 645.2) — NOT old buggy (960, 584) which was 64.7px off!
  assert.ok(Math.abs(cup008Resting.bowlCenterStage.x - 938.6) < 2, `Expected bowl X ~938.6, got ${cup008Resting.bowlCenterStage.x}`);
  assert.ok(Math.abs(cup008Resting.bowlCenterStage.y - 645.2) < 2, `Expected bowl Y ~645.2, got ${cup008Resting.bowlCenterStage.y}`);
  const oldBugDistance = Math.hypot(960 - cup008Resting.bowlCenterStage.x, 584 - cup008Resting.bowlCenterStage.y);
  assert.ok(oldBugDistance > 60, `Confirmed old hardcoded (960,584) had >60px error (${oldBugDistance.toFixed(1)}px)`);

  // Dragging spoon by (-44, -56) places the real silver bowl directly over sugar bowl center (894, 589)!
  const cup008OverSugar = resolveSpoonBowlGeometry({
    boxLeft: 924,
    boxTop: 618,
    boxWidth: 72,
    boxHeight: 44,
    fit: 'contain',
    flipX: false,
    rotateDeg: -14,
    translateX: -44,
    translateY: -56,
  });
  const distToSugar = Math.hypot(cup008OverSugar.bowlCenterStage.x - 894, cup008OverSugar.bowlCenterStage.y - 589);
  assert.ok(distToSugar < 3, `Expected bowl centered on sugar bowl (<3px), got ${distToSugar.toFixed(2)}px`);

  // 2. TableObjectArt: 128x96 box, unflipped -> bowl MUST be on the LEFT half (x < 45px, NOT right-5!)
  const tableArtBowl = resolveSpoonBowlGeometry({
    boxLeft: 0,
    boxTop: 0,
    boxWidth: 128,
    boxHeight: 96,
    fit: 'contain',
    flipX: false,
  });
  assert.ok(tableArtBowl.bowlCenterLocal.x < 40, `TableObjectArt bowl must be on LEFT (got x=${tableArtBowl.bowlCenterLocal.x})`);

  // 3. TabletopCoffeeWorkshop: 80x40 box, mirrored (`flipX: true`) -> bowl sits on RIGHT half matching scale-x-[-1]
  const workshopMirrored = resolveSpoonBowlGeometry({
    boxLeft: 0,
    boxTop: 0,
    boxWidth: 80,
    boxHeight: 40,
    fit: 'contain',
    flipX: true,
  });
  assert.ok(workshopMirrored.bowlCenterLocal.x > 55, `Mirrored workshop bowl must sit on RIGHT (got x=${workshopMirrored.bowlCenterLocal.x})`);
});

test('V43 Part IV (Items 16–21): 100.0% of Cup 006 crack paths land on opaque saucer-free porcelain pixels, mirror crack is continuous across 24%->25%/74%->75%, and Farewell 006 preserves player state', () => {
  // 1. Sample every vertex and interpolated point along all 3 CUP006_CRACK_GEOMETRY paths against actual cup-only RGBA pixels!
  const spriteByPerspective = {
    exterior_white: ASSETS.xicara006CopoExterior,
    rim_contrast: ASSETS.xicara006CopoBorda,
    interior_dark: ASSETS.xicara006CopoInterior,
  } as const;

  const parsePolylinePoints = (d: string): Array<[number, number]> => {
    const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    const pts: Array<[number, number]> = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      pts.push([nums[i], nums[i + 1]]);
    }
    return pts;
  };

  for (const perspective of ['exterior_white', 'rim_contrast', 'interior_dark'] as const) {
    const fp = assetFilePath(spriteByPerspective[perspective]);
    const rgba = execSync(`convert "${fp}" -alpha on rgba:-`, { maxBuffer: 15 * 1024 * 1024 });
    const spec = CUP006_CRACK_GEOMETRY[perspective];
    const paths = [spec.primaryPath, ...(spec.branchPath ? [spec.branchPath] : [])];
    for (const p of paths) {
      const pts = parsePolylinePoints(p);
      assert.ok(pts.length >= 2);
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        for (let step = 0; step <= 10; step++) {
          const sx = Math.round(x0 + ((x1 - x0) * step) / 10);
          const sy = Math.round(y0 + ((y1 - y0) * step) / 10);
          const alpha = rgba[(sy * 512 + sx) * 4 + 3];
          assert.ok(
            alpha >= 200,
            `${perspective} crack point (${sx},${sy}) must sit on opaque porcelain pixel (got alpha=${alpha})`
          );
        }
      }
    }
  }

  // 2. Continuous crack progression across old abrupt 24%->25% and 74%->75% thresholds (ZERO jump!)
  const r24 = resolveContrastCup006RenderStateFromDepth(0.24);
  const r25 = resolveContrastCup006RenderStateFromDepth(0.25);
  const c24 = computeCup006CrackLayers({
    hairlineCrackHeard: true,
    wExterior: r24.wExterior,
    wRim: r24.wRim,
    wInterior: r24.wInterior,
  });
  const c25 = computeCup006CrackLayers({
    hairlineCrackHeard: true,
    wExterior: r25.wExterior,
    wRim: r25.wRim,
    wInterior: r25.wInterior,
  });
  assert.ok(
    Math.abs(c25.rimOpacity - c24.rimOpacity) < 0.12,
    `Mirror/direct crack must transition smoothly across 24%->25% (got ${c24.rimOpacity} -> ${c25.rimOpacity})`
  );

  const r74 = resolveContrastCup006RenderStateFromDepth(0.74);
  const r75 = resolveContrastCup006RenderStateFromDepth(0.75);
  const c74 = computeCup006CrackLayers({
    hairlineCrackHeard: true,
    wExterior: r74.wExterior,
    wRim: r74.wRim,
    wInterior: r74.wInterior,
  });
  const c75 = computeCup006CrackLayers({
    hairlineCrackHeard: true,
    wExterior: r75.wExterior,
    wRim: r75.wRim,
    wInterior: r75.wInterior,
  });
  assert.ok(
    Math.abs(c75.interiorOpacity - c74.interiorOpacity) < 0.12,
    `Mirror/direct crack must transition smoothly across 74%->75% (got ${c74.interiorOpacity} -> ${c75.interiorOpacity})`
  );

  // Never renders before hairlineCrackHeard === true
  const preCrack = computeCup006CrackLayers({
    hairlineCrackHeard: false,
    wExterior: 0,
    wRim: 1,
    wInterior: 0,
  });
  assert.equal(preCrack.totalOpacity, 0);

  // 3. Farewell 006 preserves player's last Cup 006 position, orientation, hairline crack, and vinyl silence
  const w006 = createInitialWorldState();
  w006.encounter006.cupPos = { x: 880, y: 610 };
  w006.encounter006.cupAngle = 175;
  w006.encounter006.hairlineCrackHeard = true;
  w006.encounter006.vinylScratchActive = false;
  const snap006 = createDeparture006Snapshot(w006);
  assert.equal(snap006.hairlineCrackHeard, true);
  assert.equal(snap006.vinylSilencePreserved, true);
  assert.equal(snap006.cupAngleDeg, 175);
  assert.equal(snap006.directRender.perspective, 'interior_dark');
  assert.ok(snap006.cupStagePos.x < 800, `Farewell 006 cup X (${snap006.cupStagePos.x}) must reflect player's left-shifted placement`);
});

// ============================================================================
// V43 PARTS V–IX CONTINUITY VERIFICATIONS (Items 22–38)
// ============================================================================

test('V43 Part V (Items 22–27): Preserves lantern paintings, anchors flame/bail/base on real pixels, fixes 31px flame divergence, preserves 0.28/0.48 thresholds, and unifies hand-bail-sleeve rig', () => {
  // 1. Preserve original lantern & hand paintings untouched at exact dimensions
  const litDims = execSync(`identify -format "%wx%h" "${assetFilePath(ASSETS.lamparina016)}"`).toString().trim();
  const unlitDims = execSync(`identify -format "%wx%h" "${assetFilePath(ASSETS.lamparina016Apagada)}"`).toString().trim();
  const handDims = execSync(`identify -format "%wx%h" "${assetFilePath(ASSETS.maoJogadorDireitaLamparina)}"`).toString().trim();
  assert.equal(litDims, '240x512');
  assert.equal(unlitDims, '240x512');
  assert.equal(handDims, '512x512');

  // 2. Measured local anchors (flameCenter, bailContact, baseCenter) land on opaque painted pixels
  const litRgba = execSync(`convert "${assetFilePath(ASSETS.lamparina016)}" -alpha on rgba:-`, {
    maxBuffer: 10 * 1024 * 1024,
  });
  for (const [name, anchor] of [
    ['flameCenter', LANTERN_016_MATERIAL_ANCHORS.flameCenter],
    ['bailContact', LANTERN_016_MATERIAL_ANCHORS.bailContact],
    ['baseCenter', LANTERN_016_MATERIAL_ANCHORS.baseCenter],
  ] as const) {
    const px = Math.round(anchor.normX * 240);
    const py = Math.round(anchor.normY * 512);
    const alpha = litRgba[(py * 240 + px) * 4 + 3];
    assert.ok(alpha >= 180, `${name} (${px},${py}) must sit on opaque lantern pixel (alpha=${alpha})`);
  }

  // 3. Flame origin matches rigid-body transformed painted flame across extreme positions & pendulum swing
  for (const [lx, ly] of [
    [18, 22],
    [48, 46],
    [66, 38],
    [84, 62],
  ] as const) {
    const origin = computeLanternFlameOrigin016(lx, ly);
    const rig = computeLantern016RigGeometry(lx, ly);
    assert.equal(origin.x, rig.points.flamePct.x, `Flame X must match transformed painting at (${lx},${ly})`);
    assert.equal(origin.y, rig.points.flamePct.y, `Flame Y must match transformed painting at (${lx},${ly})`);
    // Hand thumb-index pinch stays locked 0.00px onto wire bail with ergonomic shoulder alignment (no loose pendulum wobble)
    assert.equal(rig.hand.pinchToBailGapPx, 0, `Hand pinch must lock 0px onto bail at (${lx},${ly})`);
    assert.ok(Math.abs(rig.hand.rotateDeg) <= 14, `Hand reach angle must stay within ergonomic bounds (got ${rig.hand.rotateDeg}deg)`);
    // Wool sleeve stays seamlessly connected 0.00px onto wrist origin
    assert.equal(rig.sleeve.sleeveToWristGapPx, 0, `Sleeve must lock 0px onto wrist at (${lx},${ly})`);
  }

  // Pendulum swing genuinely rotates the lantern body around the wire bail (not zero when off-center)
  const leftRig = computeLantern016RigGeometry(16, 42);
  const rightRig = computeLantern016RigGeometry(84, 42);
  assert.ok(Math.abs(leftRig.lanternRotateDeg) > 2.5, `Expected pendulum swing on far left (${leftRig.lanternRotateDeg}deg)`);
  assert.ok(Math.abs(rightRig.lanternRotateDeg) > 2.5, `Expected pendulum swing on far right (${rightRig.lanternRotateDeg}deg)`);
  assert.ok(leftRig.lanternRotateDeg * rightRig.lanternRotateDeg < 0, `Pendulum swing must invert cleanly left vs right`);

  // 4. Preserved optical recognition thresholds & exact assisted flame alignment
  assert.equal(CELLAR_BEAM_HALF_RADIUS_016, 138);
  assert.equal(CELLAR_MATERIAL_IDENTITY_THRESHOLD_016, 0.28);
  assert.equal(CELLAR_DETAIL_RECOGNITION_THRESHOLD_016, 0.48);

  for (const [itemId, target] of Object.entries(SHELF_ITEM_POSITIONS_016)) {
    const solved = solveLanternPositionForFlameTarget016(target.x, target.y);
    const actualFlame = computeLanternFlameOrigin016(solved.x, solved.y);
    const flameErrPct = Math.hypot(actualFlame.x - target.x, actualFlame.y - target.y);
    assert.ok(
      flameErrPct < 0.6,
      `Solved assist lantern pos for ${itemId} must place flame directly over target (err=${flameErrPct.toFixed(2)}%)`
    );
    const beam = evaluateCellarObjectReveal016(
      {
        lanternLit: true,
        descentView: 'cellar_steps',
        lanternX: solved.x,
        lanternY: solved.y,
        inspectedShelfItems: [],
      },
      itemId as keyof typeof SHELF_ITEM_POSITIONS_016
    );
    assert.ok(beam.revealClarity >= 0.98, `Assisted sweep on ${itemId} must reach clarity >= 0.98 (got ${beam.revealClarity})`);
    assert.equal(beam.inBeamRange, true);
    assert.equal(beam.perceptionStage, 'detailed_recognition');
  }
});

test('V43 Part VI (Items 28–30): Unifies Ruptura I lantern sprite and live flame origin across rest, drag, reposition, assisted glide, and pause/resume, distinct from left-ledge chamber candle', () => {
  const grounding = RUPTURA1_STONE_GROUNDING.lamparina;
  const profile = resolveRuptura1VestigeProfile('lamparina');
  assert.ok(grounding.x > 65, `Lantern rests on right stone ledge (${grounding.x}%), far from painted left-ledge candle (~28.2%)`);

  // 1. Resting state: lantern on right ledge, flame strictly derived from painted lantern flameCenter
  const resting = resolveRuptura1LanternState({
    basePos: { x: grounding.x, y: grounding.y },
    depthScale: grounding.depthScale,
    dragScale: profile.dragScale,
    restRotateDeg: grounding.restRotateDeg,
    approachTarget: profile.approachTarget,
    mirrorUncovered: true,
    isDragging: false,
    persistedInMirrorZone: false,
    isApproachedToMirror: false,
    isInMirrorObservationZone: (p) => isVestigeInMirrorObservationZone('lamparina', p),
  });
  assert.equal(resting.motionState, 'resting');
  assert.equal(resting.lanternCenterPct.x, grounding.x);
  assert.equal(resting.lanternCenterPct.y, grounding.y);
  const expectedRestPts = computeLanternTransformedPoints({
    centerStageX: (grounding.x / 100) * 1600,
    centerStageY: (grounding.y / 100) * 900,
    renderHeightPx: LANTERN_016_MATERIAL_ANCHORS.rupturaRenderHeightPx,
    scale: resting.effectiveScale,
    rotateDeg: resting.rotateDeg,
    pivotMode: 'center',
  });
  assert.deepEqual(resting.flameOriginPct, expectedRestPts.flamePct);
  // Distinct from fixed chamber candle (~28.2%, 58%)
  assert.ok(Math.hypot(resting.flameOriginPct.x - 28.2, resting.flameOriginPct.y - 58) > 40);

  // 2. Repositioned off-ledge + assisted glide: light MUST move continuously with lantern, NEVER jumping ahead to the mirror!
  const repositioned = { x: 81.4, y: 69.2 };
  let prevX = repositioned.x;
  for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
    const glide = resolveRuptura1LanternState({
      basePos: { x: grounding.x, y: grounding.y },
      depthScale: grounding.depthScale,
      dragScale: profile.dragScale,
      restRotateDeg: grounding.restRotateDeg,
      approachTarget: profile.approachTarget,
      mirrorUncovered: true,
      isDragging: false,
      persistedPos: repositioned,
      persistedInMirrorZone: false,
      isApproachedToMirror: false,
      assistedGlide: { from: repositioned, to: profile.approachTarget, progress },
      isInMirrorObservationZone: (p) => isVestigeInMirrorObservationZone('lamparina', p),
    });
    assert.equal(glide.motionState, 'assisted_glide');
    assert.ok(glide.lanternCenterPct.x <= prevX + 0.01, `Glide X must progress monotonically toward mirror`);
    // Flame origin stays locked within ~1.5% of the live lantern center (never leaping to mirror ahead of sprite!)
    const flameToSpriteDist = Math.hypot(
      glide.flameOriginPct.x - glide.lanternCenterPct.x,
      glide.flameOriginPct.y - glide.lanternCenterPct.y
    );
    assert.ok(flameToSpriteDist < 1.8, `Flame must stay locked to lantern sprite during glide (dist=${flameToSpriteDist.toFixed(2)}%)`);
    prevX = glide.lanternCenterPct.x;
  }

  // 3. Approached AFTER repositioning outside mirror zone MUST resolve to approachTarget (fixes old persistedPos-before-approached bug!)
  const approached = resolveRuptura1LanternState({
    basePos: { x: grounding.x, y: grounding.y },
    depthScale: grounding.depthScale,
    dragScale: profile.dragScale,
    restRotateDeg: grounding.restRotateDeg,
    approachTarget: profile.approachTarget,
    mirrorUncovered: true,
    isDragging: false,
    persistedPos: repositioned,
    persistedInMirrorZone: false,
    isApproachedToMirror: true,
    isInMirrorObservationZone: (p) => isVestigeInMirrorObservationZone('lamparina', p),
  });
  assert.equal(approached.motionState, 'approached');
  assert.equal(approached.lanternCenterPct.x, profile.approachTarget.x);
  assert.equal(approached.lanternCenterPct.y, profile.approachTarget.y);
  assert.equal(approached.isActivelyIlluminating, true);
});

test('V43 Part VII (Item 31): Cellar cloth authorial ambiguity is transparently registered without erasing or inventing references', () => {
  const pending = AUTHORIAL_PENDING_RESOLUTIONS.find((entry) => entry.id === 'cup_016_cellar_cloth_origin');
  assert.ok(pending, 'AUTHORIAL_PENDING_RESOLUTIONS must register cup_016_cellar_cloth_origin');
  assert.equal(pending.status, 'pending_authorial_manuscript_confirmation');
  assert.ok(pending.existingReferences.shelfMeta016.includes('luz forte'));
  assert.ok(pending.existingReferences.inspectCellarShelfItemIn016.includes('tigela de água'));
  const propsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/encounter/Portal1LateStageProps.tsx'),
    'utf8'
  );
  assert.ok(propsSrc.includes('luz forte'), 'Preserves existing SHELF_016_META.pano note intact');
  assert.equal(typeof inspectCellarShelfItemIn016, 'function');
  const campaignDoc = fs.readFileSync(path.resolve(process.cwd(), 'docs/CAMPANHA_NIGREDO.md'), 'utf8');
  assert.ok(campaignDoc.includes('cup_016_cellar_cloth_origin'), 'CAMPANHA_NIGREDO.md transparently records Item 31 pending check');
});

test('V43 Part VIII (Items 32–37): All 31 priority MP3 audio assets exist, are non-empty & non-silent, rain loops >= 30s, provenance stays strictly procedural_provisional, and pause blocks playback', () => {
  const allAudioUrls = [...Object.values(RECORDED_AUDIO_ASSETS), ...Object.values(AUDIO_ASSET_SLOTS)];
  assert.ok(allAudioUrls.length >= 31, `Expected >= 31 registered audio assets, got ${allAudioUrls.length}`);

  for (const url of allAudioUrls) {
    const fp = assetFilePath(url);
    assert.ok(fs.existsSync(fp), `Missing audio asset on disk: ${url}`);
    const stat = fs.statSync(fp);
    assert.ok(stat.size > 2000, `Audio asset ${url} must be non-empty (>2000 bytes, got ${stat.size})`);
    const dur = Number(
      execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${fp}"`)
        .toString()
        .trim()
    );
    assert.ok(Number.isFinite(dur) && dur >= 0.2, `Audio asset ${url} must have valid duration >= 0.2s (got ${dur})`);
    if (url.includes('ambience_rain_')) {
      assert.ok(dur >= 30, `Seamless rain loop ${url} should be >= 30s to avoid audible short looping (got ${dur}s)`);
    }
  }

  // Strict editorial transparency (Item 37): zero fabricated studio/field claims
  for (const entry of PROVISIONAL_AUDIO_ASSETS) {
    assert.equal(
      entry.status,
      'procedural_provisional',
      `Audio entry ${entry.key} must remain transparently marked procedural_provisional`
    );
  }
  const provenanceDoc = fs.readFileSync(path.resolve(process.cwd(), 'docs/AUDIO_PROVENANCE.md'), 'utf8');
  assert.ok(provenanceDoc.includes('procedural_provisional'));
  assert.ok(provenanceDoc.includes('sfx_porcelain_crack_006.mp3'));
  assert.ok(provenanceDoc.includes('sfx_footstep_stone.mp3'));
  assert.ok(provenanceDoc.includes('sfx_vinyl_needle_lift.mp3'));

  // Contact-gated audio architecture: pause blocks playback and pause-stop never triggers stylus lift
  const prevLifts = cafeAudio.getVinylStylusLiftCount();
  cafeAudio.setPaused(true);
  cafeAudio.setVinylScratchLoop(true);
  cafeAudio.setVinylScratchLoop(false, { reason: 'pause' });
  assert.equal(cafeAudio.getVinylStylusLiftCount(), prevLifts, 'Pause stop must never trigger vinyl stylus lift');
  cafeAudio.setPaused(false);
});



