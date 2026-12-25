import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialWorldState } from './storage';
import { enterEpisode } from './dramaturgia';
import {
  advanceAssistedCoverSlide007,
  createAssistedCoverSlide007,
  LOCK007_ASSISTED_COVER_SLIDE_MS,
  LOCK007_COVER_GATE_START,
  LOCK007_COVER_MAX_SLIDE,
} from './lockMechanism007';
import {
  adjustMirrorAxesIn006,
  moveContrastCupIn006,
  rotateContrastCupIn006,
} from './morningsPortal1';
import {
  evaluateCup006Recognition,
  evaluateCup006UnifiedMaterialState,
  RECURRING_MEDO_JAR_STAGE_LAYOUT,
  resolvePersistentCafePOIInspection,
  resolvePersistentCafePOIs,
  resolveRecurringAdultChairStageLayout,
} from './progressiveHintsHelpers';
import {
  getAuthoredReturnOpening,
  resolveMorningDepartureStaging,
  shouldPlayAuthoredOpeningGlance,
} from './visitLifecycle';
import {
  evaluateRuptura1ClothTimeline,
  evaluateRuptura1TraversalTimeline,
  isVestigeInMirrorObservationZone,
  resolveRuptura1VestigeProfile,
  resolveVestigeDragPosition,
  RUPTURA1_TRAVERSAL_TOTAL_MS,
} from './ruptura1Helpers';
import { projectCoverRect } from '../utils/coverFrame';
import { ChairPlacementKind009, WorldState } from './types';

function makeWorldAtEpisode(episodeId: WorldState['dramaturgia']['activeEpisodeId']): WorldState {
  const base = createInitialWorldState();
  return enterEpisode(base, episodeId);
}

function withPersistedChairPosition(
  world: WorldState,
  position: ChairPlacementKind009
): WorldState {
  const existing = world.personalNotebook.vestiges.filter(
    (v) => v.id !== 'vestigio_lugar_009'
  );
  return {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      adultChairPlaced: true,
    },
    personalNotebook: {
      ...world.personalNotebook,
      vestiges: [
        ...existing,
        {
          id: 'vestigio_lugar_009',
          episodeId: '009',
          kind: 'lugar_009',
          title: 'Cadeira adulta',
          summary: 'Posição escolhida',
          location: 'mesa',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          chair009: {
            position,
            secondCupBeforeChair: true,
            dwelledInSilence: false,
          },
        },
      ],
    },
  };
}

describe('Portal I Consolidation — Part I: Cup 006 Unified Material State & Recognition', () => {
  it('unifies direct porcelain render state and mirror reflection from a single material evaluation', () => {
    const world = makeWorldAtEpisode('006');
    const enc = world.encounter006;

    const restState = evaluateCup006UnifiedMaterialState(enc);
    assert.equal(restState.directRender.perspective, 'exterior_white');
    assert.ok(restState.directRender.wExterior > 0.7);

    // Rotate porcelain to 180° — direct view flips cleanly to interior_dark
    const rotated = rotateContrastCupIn006(world, 180);
    const turnedState = evaluateCup006UnifiedMaterialState(rotated.world.encounter006);
    assert.equal(turnedState.directRender.perspective, 'interior_dark');
    assert.ok(rotated.world.encounter006.observedCupPerspectives?.includes('interior_dark'));
  });

  it('recognizes jaw immediately when sliding an occluding porcelain cup out of the mirror view', () => {
    let world = makeWorldAtEpisode('006');
    // Aim mirror toward jaw, place cup in front of mirror to occlude it, then slide cup away
    world = {
      ...world,
      encounter006: {
        ...world.encounter006,
        mirrorYawDeg: 0,
        mirrorPitchDeg: -8,
        cupPos: { x: 1120, y: 586 },
        mirrorJawObserved: false,
        mirrorInspected: false,
      },
    };

    const movedAway = moveContrastCupIn006(world, 820, 650);
    const recAfterMove = evaluateCup006Recognition(movedAway.world.encounter006);
    assert.equal(recAfterMove.unified.mirrorStudy.bothRegionsObservable, true);
    assert.equal(movedAway.world.encounter006.mirrorJawObserved, true);
    assert.equal(movedAway.world.encounter006.mirrorInspected, true);

    // Confirm mirror adjustment shares the exact same recognition path
    const adjusted = adjustMirrorAxesIn006(movedAway.world, {
      targetYawDeg: 0,
      targetPitchDeg: -6,
    });
    assert.equal(adjusted.world.encounter006.mirrorJawObserved, true);
    assert.equal(adjusted.world.encounter006.mirrorInspected, true);
  });
});

describe('Portal I Consolidation — Part I: Cup 007 Pause-Aware Assisted Cover Slide', () => {
  it('freezes assisted slide strictly while paused and resumes smoothly on unpause without jumping', () => {
    const anim0 = createAssistedCoverSlide007(0, LOCK007_COVER_MAX_SLIDE);
    assert.equal(anim0.active, true);
    assert.equal(anim0.durationMs, LOCK007_ASSISTED_COVER_SLIDE_MS);

    const alignedInput = {
      keyEngaged: true,
      keyAngleDeg: 32.5,
      coverSlidePx: 0,
    };

    // Advance 120ms while active
    const tick1 = advanceAssistedCoverSlide007(anim0, alignedInput, 120, false);
    assert.equal(tick1.shouldEmitUpdate, true);
    assert.equal(tick1.finished, false);
    assert.ok(tick1.step && tick1.step.nextCoverSlidePx > 0);

    const reachedSlide = tick1.step!.nextCoverSlidePx;
    const reachedElapsed = tick1.nextAnim.elapsedMs;

    // Pause for multiple frames — elapsed time and physical slide must remain completely frozen
    const pausedTick1 = advanceAssistedCoverSlide007(
      tick1.nextAnim,
      { ...alignedInput, coverSlidePx: reachedSlide },
      80,
      true
    );
    assert.equal(pausedTick1.shouldEmitUpdate, false);
    assert.equal(pausedTick1.finished, false);
    assert.equal(pausedTick1.nextAnim.elapsedMs, reachedElapsed);
    assert.equal(pausedTick1.desiredSlidePx, reachedSlide);

    const pausedTick2 = advanceAssistedCoverSlide007(
      pausedTick1.nextAnim,
      { ...alignedInput, coverSlidePx: reachedSlide },
      100,
      true
    );
    assert.equal(pausedTick2.shouldEmitUpdate, false);
    assert.equal(pausedTick2.nextAnim.elapsedMs, reachedElapsed);

    // Unpause — resumes smoothly from exact reached position
    const resumedTick = advanceAssistedCoverSlide007(
      pausedTick2.nextAnim,
      { ...alignedInput, coverSlidePx: reachedSlide },
      120,
      false
    );
    assert.equal(resumedTick.shouldEmitUpdate, true);
    assert.ok(resumedTick.nextAnim.elapsedMs > reachedElapsed);
    assert.ok(resumedTick.step && resumedTick.step.nextCoverSlidePx > reachedSlide);
  });

  it('halts assisted slide with resistance at the interference gate if key correspondence is incompatible', () => {
    const anim0 = createAssistedCoverSlide007(0, LOCK007_COVER_MAX_SLIDE);
    const misalignedInput = {
      keyEngaged: true,
      keyAngleDeg: 0,
      coverSlidePx: 0,
    };

    let anim = anim0;
    let cover = 0;
    let blockedBy: string = 'none';
    for (let i = 0; i < 6 && anim.active; i++) {
      const tick = advanceAssistedCoverSlide007(
        anim,
        { ...misalignedInput, coverSlidePx: cover },
        100,
        false
      );
      anim = tick.nextAnim;
      if (tick.step) {
        cover = tick.step.nextCoverSlidePx;
      }
      if (tick.blockedBy !== 'none') {
        blockedBy = tick.blockedBy;
      }
    }

    assert.equal(anim.active, false);
    assert.equal(blockedBy, 'gate_opening');
    assert.ok(cover <= LOCK007_COVER_GATE_START + 0.01);
  });
});

describe('Portal I Consolidation — Part II: Persistent Café POIs, Single Medo Jar & Adult Chair', () => {
  it('suppresses recurring shelf Medo jar in 003/014 and aligns focal camera strictly to single jar coordinates', () => {
    const base = makeWorldAtEpisode('006');
    const withMedoUnlocked: WorldState = {
      ...base,
      dramaturgia: {
        ...base.dramaturgia,
        medoLabeled: true,
      },
      encounter003: {
        ...base.encounter003,
        jarPlacedOnShelf: true,
      },
    };

    const pois006 = resolvePersistentCafePOIs(withMedoUnlocked, '006');
    assert.equal(pois006.showMedoShelfJar, true);

    const jarInspection = resolvePersistentCafePOIInspection(withMedoUnlocked, '006', 'medo_jar');
    assert.ok(jarInspection);
    assert.equal(jarInspection.focalX, RECURRING_MEDO_JAR_STAGE_LAYOUT.focalX);
    assert.equal(jarInspection.focalY, RECURRING_MEDO_JAR_STAGE_LAYOUT.focalY);
    assert.equal(jarInspection.preservedLabel, 'Medo');

    // Suppressed during 003 and 014 so there is NEVER a duplicate jar
    assert.equal(resolvePersistentCafePOIs(withMedoUnlocked, '003').showMedoShelfJar, false);
    assert.equal(resolvePersistentCafePOIs(withMedoUnlocked, '014').showMedoShelfJar, false);
    assert.equal(resolvePersistentCafePOIInspection(withMedoUnlocked, '003', 'medo_jar'), null);

    // Inspecting the recurring POI is strictly read-only and never mutates world state
    const snapshotBefore = JSON.stringify(withMedoUnlocked);
    const inspection2 = resolvePersistentCafePOIInspection(withMedoUnlocked, '006', 'medo_jar');
    assert.ok(inspection2 && inspection2.observationNote.length > 0);
    assert.equal(JSON.stringify(withMedoUnlocked), snapshotBefore);
  });

  it('persists adult chair placement from Cup 009 across position, rotation, and POI focus', () => {
    const base = makeWorldAtEpisode('008');
    const wJunto = withPersistedChairPosition(base, 'junto_mesa');
    const wJanela = withPersistedChairPosition(base, 'inclinada_janela');
    const wAfastada = withPersistedChairPosition(base, 'afastada');

    const junto = resolveRecurringAdultChairStageLayout(wJunto);
    const janela = resolveRecurringAdultChairStageLayout(wJanela);
    const afastada = resolveRecurringAdultChairStageLayout(wAfastada);

    assert.notEqual(junto.leftPx, janela.leftPx);
    assert.notEqual(janela.leftPx, afastada.leftPx);
    assert.notEqual(junto.rotateDeg, janela.rotateDeg);

    // POI focus matches persisted chair layout exactly
    const chairInspection = resolvePersistentCafePOIInspection(wJanela, '008', 'adult_chair');
    assert.ok(chairInspection);
    assert.equal(chairInspection.focalX, janela.focalX);
    assert.equal(chairInspection.focalY, janela.focalY);
  });
});

describe('Portal I Consolidation — Part III: In-Café Material Departures', () => {
  it('provides distinct in-café material departures for 002, 003, 006, 007, 009, 011, 015, and 016', () => {
    const d002 = resolveMorningDepartureStaging(makeWorldAtEpisode('002'));
    assert.equal(d002.settingKind, 'table_room');
    assert.ok(d002.materialElements.includes('folded_stained_cloth_002'));
    assert.ok(d002.materialElements.includes('resting_silver_spoon_002'));

    const d003 = resolveMorningDepartureStaging(makeWorldAtEpisode('003'));
    assert.equal(d003.settingKind, 'shelf_counter');
    assert.equal(d003.backdropKey, 'cenarioManha003');
    assert.ok(d003.materialElements.includes('corked_medo_jar_shelf_003'));

    const d006 = resolveMorningDepartureStaging(makeWorldAtEpisode('006'));
    assert.equal(d006.preserveVinylSilence, true);
    assert.ok(d006.materialElements.includes('silent_gramophone_006'));
    assert.ok(d006.materialElements.includes('brass_mirror_resting_006'));

    const d007 = resolveMorningDepartureStaging(makeWorldAtEpisode('007'));
    assert.equal(d007.settingKind, 'cellar_threshold');
    assert.equal(d007.doorClosedArchitecturePreserved, true);
    assert.equal(d007.bodeVisible, false);

    const w009Window = withPersistedChairPosition(makeWorldAtEpisode('009'), 'inclinada_janela');
    const d009 = resolveMorningDepartureStaging(w009Window);
    assert.equal(d009.persistedChairPosition, 'inclinada_janela');
    assert.ok(d009.materialElements.includes('second_untouched_cup_009'));

    const d011 = resolveMorningDepartureStaging(makeWorldAtEpisode('011'));
    assert.equal(d011.settingKind, 'doorway_crack');
    assert.equal(d011.backdropKey, 'portaBaixaAnimal011');
    assert.ok(d011.materialElements.includes('water_bowl_doorway_011'));

    const d015 = resolveMorningDepartureStaging(makeWorldAtEpisode('015'));
    assert.ok(d015.materialElements.includes('knife_put_away_015'));
    assert.ok(d015.materialElements.includes('cord_free_cup_015'));

    const d016 = resolveMorningDepartureStaging(makeWorldAtEpisode('016'));
    assert.equal(d016.settingKind, 'cellar_surface');
    assert.equal(d016.backdropKey, 'poraoDegraus016');
    assert.ok(d016.materialElements.includes('low_flame_lantern_016'));
  });
});

describe('Portal I Consolidation — Part IV: Arrival Door Cover Projection & Authored Openings', () => {
  it('projects ArrivalView wooden door hitbox accurately across 16:9, 4:3, square 1:1, and ultrawide 21:9 containers', () => {
    const doorRect = { x: 0.12, y: 0.18, width: 0.24, height: 0.66 };
    const imageAspect = 16 / 9;

    // Exact 16:9 container -> zero crop
    const p16x9 = projectCoverRect(doorRect, 1600, 900, imageAspect);
    assert.ok(Math.abs(p16x9.left - 192) < 0.5);
    assert.ok(Math.abs(p16x9.top - 162) < 0.5);
    assert.ok(Math.abs(p16x9.width - 384) < 0.5);
    assert.ok(Math.abs(p16x9.height - 594) < 0.5);

    // Narrow 1:1 square container (900x900) -> horizontal cover crop shifts left edge leftward!
    const pSquare = projectCoverRect(doorRect, 900, 900, imageAspect);
    // Rendered image is 1600x900 centered in 900x900 -> frame.left = -350px -> door left = -350 + 192 = -158px
    assert.ok(Math.abs(pSquare.left - -158) < 0.5, `Expected square left ≈ -158, got ${pSquare.left}`);
    assert.ok(Math.abs(pSquare.width - 384) < 0.5);
    assert.ok(pSquare.centerXPercent < p16x9.centerXPercent, 'Horizontal crop shifts visible door center left');

    // Ultrawide 21:9 container (2100x900) -> vertical cover crop shifts top edge upward!
    const pWide = projectCoverRect(doorRect, 2100, 900, imageAspect);
    assert.ok(pWide.width > p16x9.width);
    assert.ok(pWide.top < p16x9.top, 'Vertical crop shifts door top upward');
  });

  it('provides distinct authored opening focus cues for key mornings and never replays on resumed mid-morning saves', () => {
    const authoredIds = ['002', '003', '004', '006', '007', '009', '011', '016', '017'] as const;
    const focalSignatures = new Set<string>();

    for (const id of authoredIds) {
      const opening = getAuthoredReturnOpening(id);
      assert.ok(opening.openingFocus, `Morning ${id} must define an authored opening focus cue`);
      assert.ok(
        opening.openingFocus.durationMs >= 1500 && opening.openingFocus.durationMs <= 3000,
        `Morning ${id} opening cue must stay brief (1.5–3.0s), got ${opening.openingFocus.durationMs}`
      );
      focalSignatures.add(`${opening.openingFocus.stageX}:${opening.openingFocus.stageY}`);
    }
    assert.ok(focalSignatures.size >= 8, 'Mornings must not all share the identical initial framing');

    // Cup 007 explicitly carries knife sharpening audio cue on arrival
    assert.equal(getAuthoredReturnOpening('007').openingFocus?.audioCue, 'knife_sharpen');
    assert.equal(getAuthoredReturnOpening('006').openingFocus?.audioCue, 'vinyl_tick');

    // Fresh arrival plays glance; resumed mid-morning, completed, or reducedMotion NEVER replays
    assert.equal(
      shouldPlayAuthoredOpeningGlance({
        episodeId: '002',
        stepId: 'm002_chegada',
        reducedMotion: false,
        isCompleted: false,
      }),
      true
    );
    assert.equal(
      shouldPlayAuthoredOpeningGlance({
        episodeId: '002',
        stepId: 'm002_explorar_colher',
        reducedMotion: false,
        isCompleted: false,
      }),
      false
    );
    assert.equal(
      shouldPlayAuthoredOpeningGlance({
        episodeId: '007',
        stepId: 'm007_chegada',
        reducedMotion: true,
        isCompleted: false,
      }),
      false
    );
    assert.equal(
      shouldPlayAuthoredOpeningGlance({
        episodeId: '007',
        stepId: 'm007_chegada',
        reducedMotion: false,
        isCompleted: true,
      }),
      false
    );
  });
});

describe('Portal I Consolidation — Part VIII: Ruptura I Traversal, Cloth Continuity & Differentiated Vestiges', () => {
  it('spans 6–8 seconds across the 4 architectural traversal stages with monotonic wood-to-stone acoustics', () => {
    assert.ok(
      RUPTURA1_TRAVERSAL_TOTAL_MS >= 6000 && RUPTURA1_TRAVERSAL_TOTAL_MS <= 8000,
      `Expected traversal total in [6000..8000]ms, got ${RUPTURA1_TRAVERSAL_TOTAL_MS}ms`
    );

    let prevCafe = 1;
    let prevCellar = 0;
    const stagesSeen: string[] = [];
    for (let ms = 0; ms <= RUPTURA1_TRAVERSAL_TOTAL_MS; ms += 200) {
      const sample = evaluateRuptura1TraversalTimeline(ms, false);
      assert.ok(sample.cafeAudioGain <= prevCafe + 0.001);
      assert.ok(sample.cellarAudioGain >= prevCellar - 0.001);
      prevCafe = sample.cafeAudioGain;
      prevCellar = sample.cellarAudioGain;
      if (stagesSeen[stagesSeen.length - 1] !== sample.stageId) {
        stagesSeen.push(sample.stageId);
      }
    }
    assert.deepEqual(stagesSeen, [
      'approach_door',
      'cellar_threshold',
      'stair_descent',
      'chamber_entry',
    ]);
  });

  it('continues assisted cloth peel smoothly from any manual drag pullRatio with zero snap-back', () => {
    const startRatio = 0.37;
    const atZero = evaluateRuptura1ClothTimeline(0, false, startRatio);
    assert.ok(atZero.pullRatio >= startRatio, `Expected >= ${startRatio}, got ${atZero.pullRatio}`);
    assert.equal(atZero.isUncovered, false);

    let prevPull = atZero.pullRatio;
    for (let ms = 20; ms <= atZero.totalMs; ms += 20) {
      const sample = evaluateRuptura1ClothTimeline(ms, false, startRatio);
      assert.ok(
        sample.pullRatio >= prevPull,
        `Cloth pullRatio must never snap back (${sample.pullRatio} < ${prevPull} at ${ms}ms)`
      );
      prevPull = sample.pullRatio;
    }

    const done = evaluateRuptura1ClothTimeline(atZero.totalMs, false, startRatio);
    assert.equal(done.isUncovered, true);
    assert.equal(done.pullRatio, 1);

    const reduced = evaluateRuptura1ClothTimeline(0, true, startRatio);
    assert.equal(reduced.isUncovered, true);
    assert.equal(reduced.pullRatio, 1);
  });

  it('differentiates vestige physics: chair slides strictly on stone floor, salt & coffee drop stay grounded, lantern illuminates freely', () => {
    // Adult chair: floor_slide mode, never lifts into upper chamber air
    const chairProfile = resolveRuptura1VestigeProfile('cadeira_vazia');
    assert.equal(chairProfile.mode, 'floor_slide');
    assert.equal(chairProfile.dragScale, 1.0);
    const draggedChairUp = resolveVestigeDragPosition(
      'cadeira_vazia',
      { x: 42, y: 12 },
      { dx: 0, dy: 0 },
      { x: 18, y: 78 }
    );
    assert.ok(draggedChairUp.y >= 71 && draggedChairUp.y <= 84, `Chair must stay on stone floor, got y=${draggedChairUp.y}`);
    assert.equal(isVestigeInMirrorObservationZone('cadeira_vazia', draggedChairUp), true);

    // Salt and dried coffee stain: surface_observe mode, NEVER lift or displace off the stone
    for (const stoneMarkId of ['sal', 'gota_cafe'] as const) {
      const p = resolveRuptura1VestigeProfile(stoneMarkId);
      assert.equal(p.mode, 'surface_observe');
      assert.equal(p.allowsFreeReposition, false);
      const origin = { x: 75, y: 79.5 };
      const attempt = resolveVestigeDragPosition(stoneMarkId, { x: 50, y: 35 }, { dx: 0, dy: 0 }, origin);
      assert.deepEqual(attempt, origin, `${stoneMarkId} must remain grounded on stone`);
    }

    // Lantern: lantern_illuminate mode, freely moves near mirror glass to cast live flame light
    const lanternProfile = resolveRuptura1VestigeProfile('lamparina');
    assert.equal(lanternProfile.mode, 'lantern_illuminate');
    const raisedLantern = resolveVestigeDragPosition(
      'lamparina',
      { x: 48, y: 46 },
      { dx: 0, dy: 0 },
      { x: 24.5, y: 74.5 }
    );
    assert.equal(raisedLantern.x, 48);
    assert.equal(raisedLantern.y, 46);
    assert.equal(isVestigeInMirrorObservationZone('lamparina', raisedLantern), true);
  });
});

