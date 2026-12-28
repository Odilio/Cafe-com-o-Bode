import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialWorldState, hydrateWorldState } from './storage';
import {
  advanceEncounter001,
  BODE_PUSH_PROXIMITY_Y_001,
  computeBodePushCloserCup001,
  ENCOUNTER001_STEAM_GESTURE_THRESHOLD,
  enterCafeIntoEncounter001,
  moveCupInEncounter001,
  touchCupInEncounter001,
} from './encounter001';
import {
  buildDialogueUnits,
  CUP002_SPOON_LOGICAL_BOUNDS,
  evaluateLightReflectionStudy002,
  mapCupToStageCoords,
  mapSpoon002ToStageCoords,
  mapStageCoordsToCupLogical,
  planOpticalAssist002,
  planSpoonDeflectAngle002,
  settleTabletopCup,
  stepSpoonPointerRotate002,
} from './livingWorld';
import { resolveDialogueSuspensionState } from './encounterEngine';
import { evaluateCupDragSipIntent } from './playerHandsChoreography';
import {
  advanceEncounter003,
  confirmOpticalDiscoveryIn002,
  getEncounter003Step,
  moveSpoonIn002,
  openJarIn003,
  rotateSpoonIn002,
  setClothCoverageIn002,
} from './mornings';
import { moveContrastCupIn006, rotateContrastCupIn006 } from './morningsPortal1';
import {
  clampCup006StagePos,
  CUP006_ASSIST_EXTERIOR_MAX_DD,
  CUP006_ASSIST_INTERIOR_MIN_DD,
  CUP006_DEFAULT_STAGE_POS,
  CUP006_TABLE_BOUNDS,
  evaluateCup006UnifiedMaterialState,
  isCup006FullInspectionReady,
  planCup006PorcelainAssist,
  RECURRING_MEDO_JAR_STAGE_LAYOUT,
  resolveContrastCup006RenderStateFromDepth,
} from './progressiveHintsHelpers';
import { resolveProgressiveHintForWorld } from './progressiveHints';
import { clampToTable } from './simulation';
import {
  collectNewlyTriggeredDepartureCues,
  createDeparture002Snapshot,
  createDeparture003Snapshot,
  createDeparture015Snapshot,
  DEPARTURE_002_TOTAL_MS,
  DEPARTURE_015_TOTAL_MS,
  DOORWAY_011_EXIT_DOOR_RECT,
  evaluateDeparture002Timeline,
  evaluateDeparture003Timeline,
  evaluateDeparture015Timeline,
  evaluateDepartureExitRoute,
  resolveDepartureBackdropArchitecture,
} from './departureStaging';
import {
  completeMorningOpening,
  createMorningOpeningLifecycle,
  interruptMorningOpening,
  isMorningOpeningVisuallyActive,
  markMorningOpeningAudioPlayed,
  pauseMorningOpening,
  resumeMorningOpening,
  shouldPlayAuthoredOpeningGlance,
} from './visitLifecycle';
import {
  preserveVestigePositionsOnPauseRelease,
  resolveRuptura1LingerOnConclude,
} from './ruptura1Helpers';
import { projectCoverRect } from '../utils/coverFrame';
import { WorldState } from './types';

function makeEncounter001WorldAt(stepId: WorldState['encounter001']['stepId']): WorldState {
  let w = enterCafeIntoEncounter001(createInitialWorldState()).world;
  w = {
    ...w,
    hasMetBode: true,
    encounter001: {
      ...w.encounter001,
      stepId,
      coffeeServedInEncounter: true,
      coffeeOfferStatus: 'served',
      cupTouched: false,
      steamStaircaseActive: false,
      cupPushedCloser: false,
      cupGestureOrigin: null,
      isDwellingInSilence: false,
    },
    tableObjects: {
      ...w.tableObjects,
      xicara: {
        ...w.tableObjects.xicara,
        x: 415,
        y: 425,
        fill: 0.85,
        heat: 0.88,
      },
    },
  };
  return w;
}

function makeCup002World(): WorldState {
  const base = createInitialWorldState();
  return {
    ...base,
    visit: { ...base.visit, phase: 'active' },
    perspective: 'sala',
    dramaturgia: {
      ...base.dramaturgia,
      activeEpisodeId: '002',
    },
    opticalControls: {
      ...(base.opticalControls ?? { overheadOn: true, clothOcclusion: 0 }),
      overheadOn: true,
      clothOcclusion: 0,
    },
    tableObjects: {
      ...base.tableObjects,
      vela: { ...base.tableObjects.vela, active: true },
      colher: { ...base.tableObjects.colher, x: 545, y: 425, angle: -24 },
      xicara: { ...base.tableObjects.xicara, x: 455, y: 465, fill: 0.8 },
    },
    encounter002: {
      ...base.encounter002,
      stepId: 'm002_explorar_colher',
      spoonObserved: true,
      clothOnLamp: false,
      clothCoverage: 0,
      spoonRotationCount: 0,
      reflectionSmileState: 'harsh_tense',
      isDwellingInSilence: false,
    },
  };
}

function makeCup006World(overrides?: Partial<WorldState['encounter006']>): WorldState {
  const base = createInitialWorldState();
  return {
    ...base,
    visit: { ...base.visit, phase: 'active' },
    perspective: 'sala',
    dramaturgia: {
      ...base.dramaturgia,
      activeEpisodeId: '006',
    },
    encounter006: {
      ...base.encounter006,
      stepId: 'm006_porcelana_espelho',
      cupAngle: 20,
      cupPos: { ...CUP006_DEFAULT_STAGE_POS },
      observedCupPerspectives: ['exterior_white'],
      cupInspected: false,
      mirrorJawObserved: false,
      mirrorInspected: false,
      isDwellingInSilence: false,
      ...overrides,
    },
  };
}

test('Part I (Item 1): direct cup touch and textual choice unify identically on mov6_cao_trancado & mov6_resistencia_sombra without hijacking other beats', () => {
  for (const [beat, choiceId] of [
    ['mov6_cao_trancado', 'pausa_calor'],
    ['mov6_resistencia_sombra', 'pousar_dedos_xicara'],
  ] as const) {
    const start = makeEncounter001WorldAt(beat);
    const viaDirectTouch = touchCupInEncounter001(start);
    const viaTextChoice = advanceEncounter001(start, choiceId);

    assert.equal(viaDirectTouch.changed, true);
    assert.equal(viaDirectTouch.audioCue, 'ceramic');
    assert.equal(viaTextChoice.audioCue, 'ceramic');

    assert.equal(viaDirectTouch.world.encounter001.stepId, 'mov6_toque_xicara');
    assert.equal(viaTextChoice.world.encounter001.stepId, 'mov6_toque_xicara');
    assert.equal(viaDirectTouch.world.encounter001.cupTouched, true);
    assert.equal(viaTextChoice.world.encounter001.cupTouched, true);
    assert.equal(viaDirectTouch.world.encounter001.framing, 'plano_detalhe');
    assert.equal(viaTextChoice.world.encounter001.framing, 'plano_detalhe');
    assert.equal(viaDirectTouch.world.encounter001.bodePose, 'olhar_xicara');
    assert.equal(viaTextChoice.world.encounter001.bodePose, 'olhar_xicara');
    assert.equal(viaDirectTouch.world.lastObservation, viaTextChoice.world.lastObservation);
  }

  // Unrelated dialogue beats must NEVER be hijacked by touching the cup
  for (const beat of [
    'mov4_mesa_servida',
    'mov5_pergunta_humana_1',
    'mov6_aceitar_riso',
    'mov7_luz_desce',
  ] as const) {
    const start = makeEncounter001WorldAt(beat);
    const res = touchCupInEncounter001(start);
    assert.equal(res.world.encounter001.stepId, beat);
    assert.equal(res.world.encounter001.cupTouched, true);
  }
});

test('Part I (Item 2): Morning 001 steam triggers identically across delicate and single drags, ignores oscillations and separate gestures', () => {
  const sequences: Array<{ label: string; steps: number; stepDelta: number }> = [
    { label: '20x2', steps: 20, stepDelta: 2 },
    { label: '8x5', steps: 8, stepDelta: 5 },
    { label: '4x10', steps: 4, stepDelta: 10 },
    { label: '2x20', steps: 2, stepDelta: 20 },
    { label: '1x40', steps: 1, stepDelta: 40 },
  ];

  for (const seq of sequences) {
    let w = makeEncounter001WorldAt('mov6_escutar_trono');
    const origin = { x: w.tableObjects.xicara.x, y: w.tableObjects.xicara.y };
    for (let i = 1; i <= seq.steps; i += 1) {
      w = moveCupInEncounter001(w, origin.x + i * seq.stepDelta, origin.y, {
        gestureOrigin: origin,
      }).world;
    }
    assert.equal(
      w.encounter001.steamStaircaseActive,
      true,
      `Sequence ${seq.label} should trigger steam staircase (threshold=${ENCOUNTER001_STEAM_GESTURE_THRESHOLD})`
    );
    assert.equal(w.encounter001.stepId, 'mov7_vapor_escada');
  }

  // 20 oscillations of +/-5 around origin must NEVER trigger steam
  {
    let w = makeEncounter001WorldAt('mov6_escutar_trono');
    const origin = { x: w.tableObjects.xicara.x, y: w.tableObjects.xicara.y };
    for (let i = 0; i < 20; i += 1) {
      const targetX = i % 2 === 0 ? origin.x + 5 : origin.x - 5;
      w = moveCupInEncounter001(w, targetX, origin.y, { gestureOrigin: origin }).world;
    }
    assert.equal(w.encounter001.steamStaircaseActive, false);
    assert.equal(w.encounter001.stepId, 'mov6_escutar_trono');
  }

  // Two independent 10-unit gestures separated by settleTabletopCup must NOT accumulate
  {
    let w = makeEncounter001WorldAt('mov6_escutar_trono');
    const o1 = { x: w.tableObjects.xicara.x, y: w.tableObjects.xicara.y };
    w = moveCupInEncounter001(w, o1.x + 10, o1.y, { gestureOrigin: o1 }).world;
    assert.equal(w.encounter001.steamStaircaseActive, false);
    w = settleTabletopCup(w);
    assert.equal(w.encounter001.cupGestureOrigin, null);
    const o2 = { x: w.tableObjects.xicara.x, y: w.tableObjects.xicara.y };
    w = moveCupInEncounter001(w, o2.x + 10, o2.y, { gestureOrigin: o2 }).world;
    assert.equal(w.encounter001.steamStaircaseActive, false);
    assert.equal(w.encounter001.stepId, 'mov6_escutar_trono');
  }

  // Dragging against clamped table boundary where net real motion < 18 must NOT trigger steam
  {
    let w = makeEncounter001WorldAt('mov6_escutar_trono');
    const edge = clampToTable(950, 425);
    w = {
      ...w,
      tableObjects: {
        ...w.tableObjects,
        xicara: { ...w.tableObjects.xicara, x: edge.x, y: edge.y },
      },
    };
    const origin = { x: edge.x, y: edge.y };
    w = moveCupInEncounter001(w, 950, 425, { gestureOrigin: origin }).world;
    assert.equal(w.encounter001.steamStaircaseActive, false);
  }
});

test('Part I (Item 3): Morning 001 porcelain pointer transform is exact inverse of mapCupToStageCoords with zero involuntary sips', () => {
  const startStage = mapCupToStageCoords(500, 425);
  // 100px horizontal stage drag -> 100px horizontal stage render
  const horizLogical = mapStageCoordsToCupLogical(startStage.x + 100, startStage.y);
  const horizRendered = mapCupToStageCoords(horizLogical.x, horizLogical.y);
  assert.ok(Math.abs(horizRendered.x - (startStage.x + 100)) <= 1);
  assert.ok(Math.abs(horizRendered.y - startStage.y) <= 1);

  // 30px vertical stage drag inside oak table bounds -> 30px vertical stage render (1:1 fidelity)
  const vertLogical = mapStageCoordsToCupLogical(startStage.x, startStage.y + 30);
  const vertRendered = mapCupToStageCoords(vertLogical.x, vertLogical.y);
  assert.ok(Math.abs(vertRendered.x - startStage.x) <= 1);
  assert.ok(Math.abs(vertRendered.y - (startStage.y + 30)) <= 1);

  // Routine tabletop drags must never trigger involuntary sip intent
  assert.equal(
    evaluateCupDragSipIntent({
      startStageX: startStage.x,
      startStageY: startStage.y,
      curStageX: startStage.x + 100,
      curStageY: startStage.y,
      canSip: true,
    }).intentRatio,
    0
  );
  assert.equal(
    evaluateCupDragSipIntent({
      startStageX: startStage.x,
      startStageY: startStage.y,
      curStageX: startStage.x - 80,
      curStageY: startStage.y - 35,
      canSip: true,
    }).intentRatio,
    0
  );
  assert.equal(
    evaluateCupDragSipIntent({
      startStageX: startStage.x,
      startStageY: startStage.y,
      curStageX: startStage.x + 10,
      curStageY: startStage.y + 20,
      canSip: true,
    }).intentRatio,
    0
  );
});

test('Part I (Item 4): Bode closing push never pulls cup away when Y>=620 and plays slide cue only on real displacement', () => {
  const cases: Array<{
    startY: number;
    expectedY: number;
    expectedMoved: boolean;
    expectedCue: 'cup_slide' | 'none';
  }> = [
    { startY: 425, expectedY: 461, expectedMoved: true, expectedCue: 'cup_slide' },
    { startY: 580, expectedY: 616, expectedMoved: true, expectedCue: 'cup_slide' },
    { startY: 610, expectedY: BODE_PUSH_PROXIMITY_Y_001, expectedMoved: true, expectedCue: 'cup_slide' },
    { startY: 620, expectedY: 620, expectedMoved: false, expectedCue: 'none' },
    { startY: 640, expectedY: 640, expectedMoved: false, expectedCue: 'none' },
    { startY: 660, expectedY: 660, expectedMoved: false, expectedCue: 'none' },
  ];

  for (const c of cases) {
    let w = makeEncounter001WorldAt('mov7_luz_desce');
    w = {
      ...w,
      encounter001: {
        ...w.encounter001,
        steamStaircaseActive: true,
        doorDiscovered: true,
      },
      tableObjects: {
        ...w.tableObjects,
        xicara: { ...w.tableObjects.xicara, x: 415, y: c.startY },
      },
    };
    const pure = computeBodePushCloserCup001(w.tableObjects);
    assert.equal(pure.moved, c.expectedMoved, `pure moved mismatch at Y=${c.startY}`);
    assert.equal(pure.objects.xicara.y, c.expectedY, `pure Y mismatch at Y=${c.startY}`);

    const res = advanceEncounter001(w, 'continuar_final');
    assert.equal(res.audioCue, c.expectedCue, `audioCue mismatch at Y=${c.startY}`);
    assert.equal(res.world.tableObjects.xicara.y, c.expectedY, `world Y mismatch at Y=${c.startY}`);
    assert.equal(res.world.encounter001.cupPushedCloser, c.expectedMoved, `cupPushedCloser mismatch at Y=${c.startY}`);
    assert.equal(res.world.encounter001.stepId, 'mov8_empurra_xicara');
    assert.equal(
      res.world.encounter001.bodePose,
      c.expectedMoved ? 'empurrar_xicara' : 'repouso'
    );

    // Must still conclude naturally into mov8_silencio_livre
    const closing = advanceEncounter001(res.world, 'ficar_a_mesa');
    assert.equal(closing.world.encounter001.stepId, 'mov8_silencio_livre');
  }
});

test('Part II (Items 6-9): planOpticalAssist002 succeeds on 288/288 configurations with zero spoon repositioning and strict tier priority', () => {
  const positions = [
    { x: 340, y: 360 },
    { x: 450, y: 360 },
    { x: 560, y: 360 },
    { x: 675, y: 360 },
    { x: 340, y: 440 },
    { x: 450, y: 440 },
    { x: 545, y: 425 },
    { x: 675, y: 440 },
    { x: 340, y: 520 },
    { x: 450, y: 520 },
    { x: 560, y: 520 },
    { x: 675, y: 520 },
  ];
  const angles = [-24, 15, 66, 130];
  const coverages = [0, 0.32, 0.72];
  const candleStates = [true, false];

  let total = 0;
  let solved = 0;
  let repositioned = 0;

  for (const pos of positions) {
    assert.ok(pos.x >= CUP002_SPOON_LOGICAL_BOUNDS.minX && pos.x <= CUP002_SPOON_LOGICAL_BOUNDS.maxX);
    assert.ok(pos.y >= CUP002_SPOON_LOGICAL_BOUNDS.minY && pos.y <= CUP002_SPOON_LOGICAL_BOUNDS.maxY);
    for (const angle of angles) {
      for (const cov of coverages) {
        for (const candleActive of candleStates) {
          total += 1;
          let w = makeCup002World();
          w = {
            ...w,
            tableObjects: {
              ...w.tableObjects,
              vela: { ...w.tableObjects.vela, active: candleActive },
              colher: { ...w.tableObjects.colher, x: pos.x, y: pos.y, angle },
            },
            encounter002: {
              ...w.encounter002,
              clothCoverage: cov,
              clothOnLamp: cov >= 0.5,
            },
            opticalControls: {
              overheadOn: true,
              clothOcclusion: cov,
            },
          };

          const plan = planOpticalAssist002(w);
          if (plan.targetSpoonPos) repositioned += 1;

          // Execute plan using the exact same game mutations used in App.tsx
          if (plan.needsOverheadOn) {
            w = {
              ...w,
              opticalControls: { ...(w.opticalControls ?? { overheadOn: true, clothOcclusion: cov }), overheadOn: true },
            };
          }
          if (plan.needsCandle) {
            w = {
              ...w,
              tableObjects: { ...w.tableObjects, vela: { ...w.tableObjects.vela, active: true } },
            };
          }
          if (plan.targetSpoonPos) {
            w = moveSpoonIn002(w, plan.targetSpoonPos.x, plan.targetSpoonPos.y).world;
          }
          if (plan.targetSpoonAngle !== null && Math.abs(plan.targetSpoonDeltaDeg) >= 0.5) {
            w = rotateSpoonIn002(w, plan.targetSpoonDeltaDeg).world;
          }
          if (plan.targetClothCoverage !== null) {
            w = setClothCoverageIn002(w, plan.targetClothCoverage).world;
          }

          const finalStudy = evaluateLightReflectionStudy002(w, false);
          assert.equal(
            finalStudy.isLegibleForDiscovery,
            true,
            `Failed at pos=(${pos.x},${pos.y}) angle=${angle} cov=${cov} candle=${candleActive} tier=${plan.tier}`
          );
          const confirmed = confirmOpticalDiscoveryIn002(w);
          assert.equal(confirmed.changed, true);
          assert.equal(confirmed.world.encounter002.reflectionSmileState, 'softened');
          solved += 1;
        }
      }
    }
  }

  assert.equal(total, 288);
  assert.equal(solved, 288);
  assert.equal(repositioned, 0);

  // Strict tier checks
  // Tier 0: already_sufficient touches nothing
  {
    let w = makeCup002World();
    w = rotateSpoonIn002(w, 90).world;
    w = setClothCoverageIn002(w, 0.65).world;
    const plan = planOpticalAssist002(w);
    assert.equal(plan.tier, 'already_sufficient');
    assert.equal(plan.targetClothCoverage, null);
    assert.equal(plan.targetSpoonAngle, null);
    assert.equal(plan.targetSpoonPos, null);
    assert.equal(plan.needsCandle, false);
    assert.equal(plan.needsOverheadOn, false);
  }

  // Tier 1: cloth_only preserves spoon angle & pos
  {
    let w = makeCup002World();
    w = rotateSpoonIn002(w, 90).world; // 66° already deflects glare
    const plan = planOpticalAssist002(w);
    assert.equal(plan.tier, 'cloth_only');
    assert.equal(plan.targetSpoonAngle, null);
    assert.equal(plan.targetSpoonPos, null);
    assert.ok(plan.targetClothCoverage !== null && plan.targetClothCoverage >= 0.3);
  }

  // Tier 2: spoon_angle_only preserves cloth coverage & pos
  {
    let w = makeCup002World();
    w = setClothCoverageIn002(w, 0.65).world; // cloth already filters; spoon at -24° peak glare
    const plan = planOpticalAssist002(w);
    assert.equal(plan.tier, 'spoon_angle_only');
    assert.equal(plan.targetClothCoverage, null);
    assert.equal(plan.targetSpoonPos, null);
    assert.ok(plan.targetSpoonAngle !== null);
  }

  // Tier 3: spoon_and_cloth preserves spoon pos
  {
    const w = makeCup002World(); // cloth=0, spoon=-24°
    const plan = planOpticalAssist002(w);
    assert.equal(plan.tier, 'spoon_and_cloth');
    assert.equal(plan.targetSpoonPos, null);
    assert.ok(plan.targetSpoonAngle !== null);
    assert.ok(plan.targetClothCoverage !== null);
  }

  // Tier 4: overheadOff triggers fallback_extended
  {
    let w = makeCup002World();
    w = {
      ...w,
      opticalControls: { overheadOn: false, clothOcclusion: 0 },
    };
    const plan = planOpticalAssist002(w);
    assert.equal(plan.tier, 'fallback_extended');
    assert.equal(plan.needsOverheadOn, true);
    assert.equal(plan.expectedStudy.isLegibleForDiscovery, true);
  }

  // Helper planSpoonDeflectAngle002 deflects from peak glare into low-glare arc
  {
    const w = makeCup002World();
    const deflect = planSpoonDeflectAngle002(w);
    assert.ok(Math.abs(deflect.deltaDeg) >= 35);
    const after = rotateSpoonIn002(w, deflect.deltaDeg).world;
    assert.equal(evaluateLightReflectionStudy002(after, false).spoonDeflectsGlare, true);
  }
});

test('Part II (Item 10): stepSpoonPointerRotate002 preserves 100% of sub-0.4° movements, wraps smoothly across ±180°, and keeps pivot safety zone', () => {
  const cx = 500;
  const cy = 500;
  const radius = 80;

  // 12 x 1° vs 40 x 0.3° must produce identical 12.0° cumulative rotation
  const simulate = (steps: number, degPerStep: number, startDeg = 10) => {
    let curDeg = startDeg;
    let lastClientX = cx + Math.cos((curDeg * Math.PI) / 180) * radius;
    let lastPointerAngleDeg =
      (Math.atan2(
        Math.sin((curDeg * Math.PI) / 180) * radius,
        Math.cos((curDeg * Math.PI) / 180) * radius
      ) *
        180) /
      Math.PI;
    let acc = 0;
    let totalApplied = 0;

    for (let i = 1; i <= steps; i += 1) {
      curDeg = startDeg + i * degPerStep;
      const nextX = cx + Math.cos((curDeg * Math.PI) / 180) * radius;
      const nextY = cy + Math.sin((curDeg * Math.PI) / 180) * radius;
      const step = stepSpoonPointerRotate002({
        pointerClientX: nextX,
        pointerClientY: nextY,
        centerClientX: cx,
        centerClientY: cy,
        lastPointerAngleDeg,
        lastClientX,
        accumulatedDeltaDeg: acc,
      });
      totalApplied += step.appliedDeltaDeg;
      acc = step.nextAccumulatedDeltaDeg;
      lastPointerAngleDeg = step.nextPointerAngleDeg;
      lastClientX = step.nextClientX;
    }
    return totalApplied + acc;
  };

  const gross = simulate(12, 1.0, 10);
  const fine = simulate(40, 0.3, 10);
  assert.ok(Math.abs(gross - 12.0) < 0.02, `gross=${gross}`);
  assert.ok(Math.abs(fine - 12.0) < 0.02, `fine=${fine}`);
  assert.ok(Math.abs(gross - fine) < 0.02);

  // Crossing ±180° wrap boundary smoothly
  const wrapped = simulate(20, 0.5, 175);
  assert.ok(Math.abs(wrapped - 10.0) < 0.02, `wrapped=${wrapped}`);

  // Inside central pivot safety radius (dist <= 14px) uses stable linear fallback instead of chaotic atan2 flip
  const insidePivot = stepSpoonPointerRotate002({
    pointerClientX: cx + 5,
    pointerClientY: cy + 5,
    centerClientX: cx,
    centerClientY: cy,
    lastPointerAngleDeg: 0,
    lastClientX: cx + 5,
    accumulatedDeltaDeg: 0,
  });
  assert.equal(insidePivot.appliedDeltaDeg, 0);
  assert.equal(insidePivot.nextPointerAngleDeg, 0);
});

test('Part III (Items 12-16): planCup006PorcelainAssist adapts to every tabletop position, prefers local rotation, repositions minimally when needed, and preserves 0.25/0.75 thresholds', () => {
  // Confirm core recognition thresholds 0.25 and 0.75 remain untouched
  assert.equal(resolveContrastCup006RenderStateFromDepth(0.24).perspective, 'exterior_white');
  assert.equal(resolveContrastCup006RenderStateFromDepth(0.25).perspective, 'rim_contrast');
  assert.equal(resolveContrastCup006RenderStateFromDepth(0.74).perspective, 'rim_contrast');
  assert.equal(resolveContrastCup006RenderStateFromDepth(0.75).perspective, 'interior_dark');

  // Default position (1065, 611) must NOT reposition — rotation alone suffices
  {
    const w = makeCup006World({ cupPos: { x: 1065, y: 611 }, cupAngle: 20 });
    const plan = planCup006PorcelainAssist(w.encounter006);
    assert.equal(plan.targetPerspective, 'interior_dark');
    assert.equal(plan.needsReposition, false);
    assert.ok(plan.expectedDirectDotDd >= CUP006_ASSIST_INTERIOR_MIN_DD);

    const after = rotateContrastCupIn006(w, plan.angleDeltaDeg).world;
    const insp = isCup006FullInspectionReady(after.encounter006);
    assert.equal(insp.exteriorSeen, true);
    assert.equal(insp.interiorSeen, true);
    assert.equal(after.encounter006.cupInspected, true);
  }

  // Far-corner positions where interior cannot reach comfortable Dd >= 0.80 must reposition locally (NOT reset to default 1065,611)
  const cornerPositions = [
    { x: 780, y: 678 },
    { x: 780, y: 676 },
    { x: 780, y: 640 },
    { x: 805, y: 664 },
  ];
  for (const pos of cornerPositions) {
    let w = makeCup006World({ cupPos: pos, cupAngle: 20, observedCupPerspectives: ['exterior_white'] });
    const plan = planCup006PorcelainAssist(w.encounter006);
    assert.equal(plan.targetPerspective, 'interior_dark');
    assert.equal(plan.needsReposition, true, `Corner (${pos.x},${pos.y}) should require local reposition`);
    const distToDefault = Math.hypot(
      CUP006_DEFAULT_STAGE_POS.x - pos.x,
      CUP006_DEFAULT_STAGE_POS.y - pos.y
    );
    assert.ok(
      plan.repositionDistancePx < distToDefault - 40,
      `Assist at (${pos.x},${pos.y}) moved ${plan.repositionDistancePx}px vs default ${distToDefault.toFixed(1)}px — must pick nearest valid oak spot, not reset to default`
    );

    // Execute Act 1 (slide) then Act 2 (rotate)
    w = moveContrastCupIn006(w, plan.targetPos.x, plan.targetPos.y).world;
    if (Math.abs(plan.angleDeltaDeg) >= 1) {
      w = rotateContrastCupIn006(w, plan.angleDeltaDeg).world;
    }
    const unified = evaluateCup006UnifiedMaterialState(w.encounter006);
    assert.equal(unified.directRender.perspective, 'interior_dark');
    assert.ok(unified.cupReflection.directDotDd >= CUP006_ASSIST_INTERIOR_MIN_DD);
    const insp = isCup006FullInspectionReady(w.encounter006);
    assert.equal(insp.exteriorSeen, true);
    assert.equal(insp.interiorSeen, true);
    assert.equal(w.encounter006.cupInspected, true);
  }

  // Full tabletop grid for BOTH target perspectives (interior_dark & exterior_white)
  for (let x = CUP006_TABLE_BOUNDS.minX; x <= CUP006_TABLE_BOUNDS.maxX; x += 65) {
    for (let y = CUP006_TABLE_BOUNDS.minY; y <= CUP006_TABLE_BOUNDS.maxY; y += 36) {
      const clamped = clampCup006StagePos(x, y);
      // Need interior_dark
      {
        const w = makeCup006World({
          cupPos: clamped,
          cupAngle: 25,
          observedCupPerspectives: ['exterior_white'],
        });
        const plan = planCup006PorcelainAssist(w.encounter006);
        assert.equal(plan.targetPerspective, 'interior_dark');
        assert.ok(plan.expectedDirectDotDd >= CUP006_ASSIST_INTERIOR_MIN_DD);
      }
      // Need exterior_white
      {
        const w = makeCup006World({
          cupPos: clamped,
          cupAngle: 180,
          observedCupPerspectives: ['interior_dark'],
        });
        const plan = planCup006PorcelainAssist(w.encounter006);
        assert.equal(plan.targetPerspective, 'exterior_white');
        assert.ok(plan.expectedDirectDotDd <= CUP006_ASSIST_EXTERIOR_MAX_DD);
      }
    }
  }
});

test('Part IV (Items 17-19): progressive hints keep 3-level structure with relational Cup 002 / Cup 006 copy and preserve mirror assist', () => {
  const w002 = makeCup002World();
  const h002 = resolveProgressiveHintForWorld(w002);
  assert.ok(h002 !== null);
  assert.equal(h002.level3ActionId, 'assist_002_filter_lamp');
  assert.ok(h002.level1FocusLabel.length > 10);
  assert.ok(h002.level2Cue.length > 10);
  assert.ok(h002.level3Label.length > 10);

  const w006Cup = makeCup006World({ stepId: 'm006_porcelana_espelho' });
  const h006Cup = resolveProgressiveHintForWorld(w006Cup);
  assert.ok(h006Cup !== null);
  assert.equal(h006Cup.level3ActionId, 'assist_006_rotate_cup');

  const w006Mirror = makeCup006World({
    stepId: 'm006_porcelana_espelho',
    observedCupPerspectives: ['exterior_white', 'interior_dark'],
    cupInspected: true,
    mirrorJawObserved: false,
    mirrorInspected: false,
  });
  const h006Mirror = resolveProgressiveHintForWorld(w006Mirror);
  assert.ok(h006Mirror !== null);
  assert.equal(h006Mirror.level3ActionId, 'assist_006_orient_mirror');
});

// ============================================================================
// PARTS V–X — READING CONTINUITY, DEPARTURES, PAUSE/RESUME, RUPTURA I & SAVES
// ============================================================================

test('Part V (Item 20): DialogueBand suspension preserves mounted state while blocking timers and input', () => {
  const normal = resolveDialogueSuspensionState({
    hudHidden: false,
    hasActivePersistentPoi: false,
    isHallContemplation: false,
  });
  assert.equal(normal.keepMounted, true);
  assert.equal(normal.visuallySuspended, false);
  assert.equal(normal.blockTimersAndInput, false);

  const duringHudHide = resolveDialogueSuspensionState({
    hudHidden: true,
    hasActivePersistentPoi: false,
  });
  assert.equal(duringHudHide.keepMounted, true);
  assert.equal(duringHudHide.visuallySuspended, true);
  assert.equal(duringHudHide.blockTimersAndInput, true);

  const duringPoiFocus = resolveDialogueSuspensionState({
    hudHidden: false,
    hasActivePersistentPoi: true,
  });
  assert.equal(duringPoiFocus.keepMounted, true);
  assert.equal(duringPoiFocus.visuallySuspended, true);
  assert.equal(duringPoiFocus.blockTimersAndInput, true);
});

test('Part V (Items 21–22): buildDialogueUnits coalesces consecutive narrator prose without losing a single word and keeps autoAdvance off by default', () => {
  const fresh = createInitialWorldState();
  assert.equal(fresh.autoAdvanceDialogue, false);

  const sensoryProse = 'A rolha cede com um estalo seco.';
  const lines = [
    'Uma névoa fina escapa pelo gargalo escuro.',
    'O cheiro frio toca a madeira.',
    '— O que saiu daí?',
  ];
  const units = buildDialogueUnits({
    stepId: 'm003_test_pacing',
    speaker: 'O Bode',
    voiceKind: 'narration',
    sensoryProse,
    lines,
  });

  // First three narrator sentences coalesce into 1 cohesive reading unit; spoken line remains separate
  assert.equal(units.length, 2);
  assert.equal(units[0].speakerRole, 'narrator');
  assert.ok(units[0].text.includes(sensoryProse));
  assert.ok(units[0].text.includes(lines[0]));
  assert.ok(units[0].text.includes(lines[1]));
  assert.equal(units[1].speakerRole, 'bode');
  assert.equal(units[1].text, lines[2]);

  // Verify Morning 003 reference sequence stays intact through authorial naming & shelf
  let w003: WorldState = {
    ...fresh,
    dramaturgia: { ...fresh.dramaturgia, activeEpisodeId: '003' },
  };
  assert.equal(getEncounter003Step(w003).stepId, 'm003_chegada');
  for (let i = 0; i < 4; i++) {
    const step = getEncounter003Step(w003);
    if (step.stepId === 'm003_frascos_prateleira') break;
    assert.ok(step.choices.length > 0, `Expected choices on ${step.stepId}`);
    w003 = advanceEncounter003(w003, step.choices[0].id).world;
  }
  w003 = openJarIn003(w003, 'medo_escuro').world;
  assert.ok(w003.encounter003.openedJars.includes('medo_escuro'));
  const openedBeat = getEncounter003Step(w003);
  const openedUnits = buildDialogueUnits({
    stepId: openedBeat.stepId,
    speaker: openedBeat.speaker,
    voiceKind: openedBeat.voiceKind,
    sensoryProse: openedBeat.sensoryProse,
    lines: openedBeat.lines,
    lineSpeakers: openedBeat.lineSpeakers,
  });
  assert.ok(openedUnits.length >= 1 && openedUnits.length <= 4);
});

test('Part VI (Items 23–25): Departure backdrop architecture never places a fake door over windows or stone walls and projects Cup 011 doorway accurately', () => {
  const tableArch = resolveDepartureBackdropArchitecture('table_room', 'encontroFundo');
  assert.equal(tableArch.hasVisibleExitDoor, false);
  assert.equal(tableArch.normalizedExitDoorRect, null);
  assert.equal(tableArch.exitRouteStages[tableArch.exitRouteStages.length - 1].backdropKey, 'ruaChuvosa');

  const shelfArch = resolveDepartureBackdropArchitecture('shelf_counter', 'cenarioManha003');
  assert.equal(shelfArch.hasVisibleExitDoor, false);
  assert.equal(shelfArch.normalizedExitDoorRect, null);

  const cellarArch = resolveDepartureBackdropArchitecture('cellar_threshold', 'porao');
  assert.equal(cellarArch.hasVisibleExitDoor, false);
  assert.equal(cellarArch.normalizedExitDoorRect, null);
  assert.equal(cellarArch.exitRouteStages[0].backdropKey, 'sala');

  const stepsArch = resolveDepartureBackdropArchitecture('cellar_surface', 'poraoDegraus016');
  assert.equal(stepsArch.hasVisibleExitDoor, false);
  assert.equal(stepsArch.normalizedExitDoorRect, null);
  assert.deepEqual(
    stepsArch.exitRouteStages.map((s) => s.backdropKey),
    ['poraoDegraus016', 'porao', 'sala', 'ruaChuvosa']
  );

  // Cup 011 is the ONLY painting with a visible street doorway
  const doorwayArch = resolveDepartureBackdropArchitecture('doorway_crack', 'portaBaixaAnimal011');
  assert.equal(doorwayArch.hasVisibleExitDoor, true);
  assert.deepEqual(doorwayArch.normalizedExitDoorRect, DOORWAY_011_EXIT_DOOR_RECT);

  // Projected doorway hitbox tracks painted door on both 16:9 and 4:3 viewports
  const proj16x9 = projectCoverRect(
    doorwayArch.normalizedExitDoorRect!,
    1440,
    810,
    16 / 9
  );
  const proj4x3 = projectCoverRect(
    doorwayArch.normalizedExitDoorRect!,
    1024,
    768,
    16 / 9
  );
  assert.ok(proj16x9.left > 900 && proj16x9.width > 200);
  assert.ok(proj4x3.left > 600 && proj4x3.width > 200);

  // Route evaluation progresses monotonically and finishes cleanly on reducedMotion
  const mid = evaluateDepartureExitRoute(stepsArch.exitRouteStages, 900, false);
  assert.equal(mid.stageIndex, 1);
  assert.equal(mid.completed, false);
  const reduced = evaluateDepartureExitRoute(stepsArch.exitRouteStages, 0, true);
  assert.equal(reduced.completed, true);
  assert.equal(reduced.stage.backdropKey, 'ruaChuvosa');
});

test('Part VII (Items 26–30 & 32): Materialized departures for 002, 003, and 015 preserve real ending state, avoid duplicates, and fire idempotent pause-safe cues', () => {
  // --- Cup 002 ---
  const base002 = createInitialWorldState();
  const customSpoon = { ...base002.tableObjects.colher, x: 520, y: 310, angle: 37 };
  const w002: WorldState = {
    ...base002,
    dramaturgia: {
      ...base002.dramaturgia,
      activeEpisodeId: '002',
      sceneRuntime: { ...base002.dramaturgia.sceneRuntime, clothStained: true },
    },
    tableObjects: { ...base002.tableObjects, colher: customSpoon },
    encounter002: { ...base002.encounter002, clothCoverage: 0.72 },
  };
  const snap002 = createDeparture002Snapshot(w002);
  assert.deepEqual(snap002.spoonStagePos, mapSpoon002ToStageCoords(customSpoon));
  assert.equal(snap002.spoonAngleDeg, 37);
  assert.equal(snap002.hasStain, true);

  const g002Start = evaluateDeparture002Timeline(snap002, 0, false);
  const g002Fold = evaluateDeparture002Timeline(snap002, 1200, false);
  const g002End = evaluateDeparture002Timeline(snap002, DEPARTURE_002_TOTAL_MS, false);
  assert.equal(g002Start.phase, 'approach');
  assert.equal(g002Fold.phase, 'fold');
  assert.ok(g002Fold.upperFlapFoldDeg > 30 && g002Fold.stainOpacity > 0.4);
  assert.ok(g002End.clothWidthPx < g002Start.clothWidthPx);
  assert.ok(g002End.clothHeightPx < g002Start.clothHeightPx);
  assert.equal(g002End.completed, true);

  // --- Cup 003: already corked vs open ---
  const w003Corked: WorldState = {
    ...createInitialWorldState(),
    dramaturgia: { ...createInitialWorldState().dramaturgia, activeEpisodeId: '003', medoLabeled: true },
    encounter003: {
      ...createInitialWorldState().encounter003,
      openedJars: ['medo_escuro'],
      labelWrittenByBode: true,
    },
  };
  const snap003Corked = createDeparture003Snapshot(w003Corked);
  assert.equal(snap003Corked.alreadyCorked, true);
  assert.equal(snap003Corked.needsCorking, false);
  const g003CorkedMid = evaluateDeparture003Timeline(snap003Corked, 420, false);
  assert.equal(g003CorkedMid.renderedJarCount, 1);
  assert.equal(g003CorkedMid.corkClosingSkipped, true);
  assert.equal(g003CorkedMid.corkSeated, true);
  assert.equal(g003CorkedMid.reachedCueIds.includes('cork_seat_003'), false);

  const w003Open: WorldState = {
    ...w003Corked,
    encounter003: {
      ...w003Corked.encounter003,
      openedJars: ['medo_escuro'],
      labelWrittenByBode: false,
    },
  };
  const snap003Open = createDeparture003Snapshot(w003Open);
  assert.equal(snap003Open.needsCorking, true);
  const g003CorkPhase = evaluateDeparture003Timeline(snap003Open, 480, false);
  assert.equal(g003CorkPhase.phase, 'cork_close');
  assert.ok(g003CorkPhase.corkOffsetYPx < 0);
  const g003Settled = evaluateDeparture003Timeline(snap003Open, 9999, false);
  assert.equal(g003Settled.renderedJarCount, 1);
  assert.equal(g003Settled.corkSeated, true);
  assert.equal(
    g003Settled.jarX,
    RECURRING_MEDO_JAR_STAGE_LAYOUT.leftPx + RECURRING_MEDO_JAR_STAGE_LAYOUT.widthPx / 2
  );
  assert.ok(g003Settled.reachedCueIds.includes('cork_seat_003'));
  assert.ok(g003Settled.reachedCueIds.includes('glass_on_wood_003'));

  // --- Cup 015: preserves cut cord & real cup position, lifts knife by handle ---
  const base015 = createInitialWorldState();
  const w015: WorldState = {
    ...base015,
    dramaturgia: { ...base015.dramaturgia, activeEpisodeId: '015' },
    encounter015: {
      ...base015.encounter015,
      cordCut: true,
      cupX: 38,
      cupY: 70,
      knifePos: { x: 61, y: 73 },
    },
  };
  const snap015 = createDeparture015Snapshot(w015);
  assert.equal(snap015.cordRemainsCut, true);
  assert.equal(snap015.cupStagePos.x, Number((0.38 * 1600).toFixed(1)));
  assert.equal(snap015.knifeStartPos.x, Number((0.61 * 1600).toFixed(1)));

  const g015Lift = evaluateDeparture015Timeline(snap015, 620, false);
  assert.equal(g015Lift.phase, 'grasp_and_lift');
  assert.equal(g015Lift.cordRemainsCut, true);
  assert.deepEqual(g015Lift.cupPreservedAt, snap015.cupStagePos);
  // Hand stays locked on handle offset during grasp & carry (never touching the blade)
  assert.equal(
    Number((g015Lift.handX - g015Lift.knifeX).toFixed(1)),
    snap015.handleOffsetPx.x
  );
  assert.equal(
    Number((g015Lift.handY - g015Lift.knifeY).toFixed(1)),
    snap015.handleOffsetPx.y
  );
  const g015Done = evaluateDeparture015Timeline(snap015, DEPARTURE_015_TOTAL_MS, false);
  assert.equal(g015Done.completed, true);

  // --- Idempotent foley guard across pause/resume ---
  const fired = new Set<'cloth_gather_002' | 'cloth_fold_rest_002'>();
  assert.deepEqual(
    collectNewlyTriggeredDepartureCues(fired, g002Fold.reachedCueIds),
    ['cloth_gather_002']
  );
  // Re-evaluating at same timestamp after pause/resume fires ZERO duplicates
  assert.deepEqual(
    collectNewlyTriggeredDepartureCues(fired, g002Fold.reachedCueIds),
    []
  );
  assert.deepEqual(
    collectNewlyTriggeredDepartureCues(fired, g002End.reachedCueIds),
    ['cloth_fold_rest_002']
  );
});

test('Part VIII (Item 31): 5-phase contextual morning opening preserves remaining time across pause/resume and stays permanently interrupted on voluntary action', () => {
  let lc = createMorningOpeningLifecycle({
    visitKey: '007:7',
    durationMs: 2250,
    shouldPlay: true,
    paused: false,
  });
  assert.equal(lc.phase, 'running');
  assert.equal(isMorningOpeningVisuallyActive(lc), true);
  assert.equal(lc.audioPlayed, false);

  lc = markMorningOpeningAudioPlayed(lc);
  assert.equal(lc.audioPlayed, true);

  // Pause after 900ms -> freezes with 1350ms remaining
  lc = pauseMorningOpening(lc, 900);
  assert.equal(lc.phase, 'paused');
  assert.equal(lc.remainingMs, 1350);
  assert.equal(isMorningOpeningVisuallyActive(lc), true);

  // Resume -> continues smoothly with exact remaining 1350ms and audioPlayed still true
  lc = resumeMorningOpening(lc);
  assert.equal(lc.phase, 'running');
  assert.equal(lc.remainingMs, 1350);
  assert.equal(lc.audioPlayed, true);

  // Voluntary interaction permanently interrupts and cannot resume
  lc = interruptMorningOpening(lc);
  assert.equal(lc.phase, 'interrupted');
  assert.equal(lc.remainingMs, 0);
  assert.equal(isMorningOpeningVisuallyActive(lc), false);
  assert.equal(resumeMorningOpening(lc).phase, 'interrupted');

  // Natural completion path
  let lc2 = createMorningOpeningLifecycle({
    visitKey: '002:2',
    durationMs: 2100,
    shouldPlay: true,
    paused: false,
  });
  lc2 = completeMorningOpening(lc2);
  assert.equal(lc2.phase, 'completed');
  assert.equal(isMorningOpeningVisuallyActive(lc2), false);

  // Mid-morning resumed saves never replay opening glance
  assert.equal(
    shouldPlayAuthoredOpeningGlance({
      episodeId: '007',
      stepId: 'm007_tampa_preta',
      reducedMotion: false,
      isCompleted: false,
    }),
    false
  );
});

test('Part IX (Items 34–35): Ruptura I single-click lingering avoids redundant confirmation and pause-release preserves moved vestiges', () => {
  const campaignLinger = resolveRuptura1LingerOnConclude({
    isSandbox: false,
    hasDesvelamentoHandler: true,
  });
  assert.equal(campaignLinger.shouldConclude, true);
  assert.equal(campaignLinger.enterLingeringImmediately, true);

  const sandboxLinger = resolveRuptura1LingerOnConclude({
    isSandbox: true,
    hasDesvelamentoHandler: true,
  });
  assert.equal(sandboxLinger.enterLingeringImmediately, false);

  // Releasing a movable vestige (lantern / chair) during pause commits its reached coordinates
  const initialPos = { lamparina: { x: 75.5, y: 73.8 } };
  const afterLanternPause = preserveVestigePositionsOnPauseRelease(initialPos, {
    objectId: 'lamparina',
    x: 48.2,
    y: 66.4,
  });
  assert.deepEqual(afterLanternPause.lamparina, { x: 48.2, y: 66.4 });

  // Grounded stone traces (sal, gota_cafe) remain strictly unmovable
  const afterSaltAttempt = preserveVestigePositionsOnPauseRelease(afterLanternPause, {
    objectId: 'sal',
    x: 50,
    y: 50,
  });
  assert.equal(afterSaltAttempt.sal, undefined);
});

test('Part X (Item 40): Save hydration preserves adult chair, Medo jar shelf state, Ruptura I vestiges, Caderno notes, and O Exílio reading', () => {
  const base = createInitialWorldState();
  const saved: Partial<WorldState> = {
    ...base,
    playerNotes: 'Anotação preservada do caderno.',
    dramaturgia: {
      ...base.dramaturgia,
      activeEpisodeId: 'ruptura_1',
      completedEpisodes: ['001', '002', '003', '009', '017'],
      medoLabeled: true,
      adultChairPlaced: true,
      ruptura1Stage: 'sealed',
      ruptura1Uncovered: true,
      ruptura1ChosenObject: 'lamparina',
    },
    personalNotebook: {
      ...base.personalNotebook,
      anatomiaReadIds: ['o_exilio'],
      anatomiaReadingPositions: { o_exilio: 0.65 },
    },
  };

  const hydrated = hydrateWorldState(saved);
  assert.equal(hydrated.playerNotes, 'Anotação preservada do caderno.');
  assert.equal(hydrated.dramaturgia.medoLabeled, true);
  assert.equal(hydrated.dramaturgia.adultChairPlaced, true);
  assert.equal(hydrated.dramaturgia.ruptura1Stage, 'sealed');
  assert.equal(hydrated.dramaturgia.ruptura1ChosenObject, 'lamparina');
  assert.ok(hydrated.personalNotebook.anatomiaReadIds?.includes('o_exilio'));
  assert.equal(hydrated.personalNotebook.anatomiaReadingPositions?.o_exilio, 0.65);
});

