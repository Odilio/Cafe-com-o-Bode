import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDynamicImportError,
  PRELOAD_RELOAD_COOLDOWN_MS,
  resolveErrorBoundaryRecoveryAction,
  retryDynamicImport,
  triggerGuardedAppReload,
} from './lazyWithRetry';
import {
  ASSETS,
  isSeatedBodeSprite,
  resolveBodeForegroundLayer,
  resolveBodePoseAsset,
  resolveContextualBodePoseAsset,
} from '../game/assets';
import {
  BODE_CUP_STAGE_POS,
  computeDynamicPourArc,
  computePourServingGeometry,
  CUP_009_STAGE_GEOMETRY,
  getCup009EffectivePositions,
  getSeatedKettleSpoutStagePos,
  mapCupToStageCoords,
  MAX_BODE_SERVING_REACH_PX,
  MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX,
  resolvePourPhaseState,
  SEATED_BODE_STAGE_RECT,
  STAGE_H,
  TABLE_TOP_Y,
} from '../components/encounter/encounterStageAssets';
import type { BodePose } from '../game/types';

test('isDynamicImportError identifies browser and bundler chunk fetch failures', () => {
  assert.equal(
    isDynamicImportError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://example.run.app/src/components/Encounter001View.tsx'
      )
    ),
    true
  );
  assert.equal(isDynamicImportError(new TypeError('Importing a module script failed.')), true);
  const chunkErr = new Error('Loading chunk 42 failed.');
  chunkErr.name = 'ChunkLoadError';
  assert.equal(isDynamicImportError(chunkErr), true);
  assert.equal(isDynamicImportError(new Error('Syntax error inside component')), false);
  assert.equal(isDynamicImportError(null), false);
});

test('retryDynamicImport resolves immediately when first attempt succeeds', async () => {
  let calls = 0;
  const delays: number[] = [];
  const result = await retryDynamicImport(
    async () => {
      calls += 1;
      return { default: 'ok' };
    },
    {
      retries: 3,
      baseDelayMs: 100,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );
  assert.deepEqual(result, { default: 'ok' });
  assert.equal(calls, 1);
  assert.deepEqual(delays, []);
});

test('retryDynamicImport retries transient dynamic import errors with exponential backoff', async () => {
  let calls = 0;
  const delays: number[] = [];
  const result = await retryDynamicImport(
    async () => {
      calls += 1;
      if (calls < 3) {
        throw new TypeError(
          'Failed to fetch dynamically imported module: https://example.run.app/src/components/Encounter001View.tsx'
        );
      }
      return { default: 'recovered' };
    },
    {
      retries: 3,
      baseDelayMs: 100,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );
  assert.deepEqual(result, { default: 'recovered' });
  assert.equal(calls, 3);
  assert.deepEqual(delays, [100, 200]);
});

test('retryDynamicImport does not retry non-import errors', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      retryDynamicImport(
        async () => {
          calls += 1;
          throw new Error('Unexpected state invariant failure');
        },
        { retries: 3, baseDelayMs: 10, sleep: async () => {} }
      ),
    /Unexpected state invariant failure/
  );
  assert.equal(calls, 1);
});

test('retryDynamicImport propagates error after exhausting retries', async () => {
  let calls = 0;
  const delays: number[] = [];
  await assert.rejects(
    () =>
      retryDynamicImport(
        async () => {
          calls += 1;
          throw new TypeError('Failed to fetch dynamically imported module: /src/View.tsx');
        },
        {
          retries: 2,
          baseDelayMs: 50,
          sleep: async (ms) => {
            delays.push(ms);
          },
        }
      ),
    /Failed to fetch dynamically imported module/
  );
  assert.equal(calls, 3);
  assert.deepEqual(delays, [50, 100]);
});

test('resolveErrorBoundaryRecoveryAction requires reload for dynamic import errors and reset for runtime errors', () => {
  assert.equal(
    resolveErrorBoundaryRecoveryAction(
      new TypeError('Failed to fetch dynamically imported module: /src/components/MorningEncounterView.tsx')
    ),
    'reload'
  );
  assert.equal(resolveErrorBoundaryRecoveryAction(new Error('Transient render error')), 'reset');
});

test('triggerGuardedAppReload reloads once and prevents infinite reload loops within cooldown window', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  let reloads = 0;
  const reloadFn = () => {
    reloads += 1;
  };

  assert.equal(triggerGuardedAppReload(storage, reloadFn, 10_000), true);
  assert.equal(reloads, 1);

  // Within cooldown window — must NOT trigger another reload
  assert.equal(triggerGuardedAppReload(storage, reloadFn, 10_000 + PRELOAD_RELOAD_COOLDOWN_MS - 1), false);
  assert.equal(reloads, 1);

  // After cooldown expires — allowed again
  assert.equal(triggerGuardedAppReload(storage, reloadFn, 10_000 + PRELOAD_RELOAD_COOLDOWN_MS + 1), true);
  assert.equal(reloads, 2);
});

test('all seated Bode poses resolve exclusively to seated sprites with distinct janela/porta and coordinated foreground layers', () => {
  const allPoses: BodePose[] = [
    'repouso',
    'escuta',
    'olhar_xicara',
    'empurrar_xicara',
    'sorriso_discreto',
    'inclinacao_cabeca',
    'servir_cafe',
    'beber',
    'olhar_janela',
    'direcionar_porta',
    'manipular_objeto',
  ];

  for (const pose of allPoses) {
    const resolved = resolveBodePoseAsset(pose, undefined, 'seated');
    assert.equal(
      isSeatedBodeSprite(resolved),
      true,
      `Expected seated pose ${pose} to resolve to /bode_sentado_*, got ${resolved}`
    );
  }

  assert.notEqual(
    resolveBodePoseAsset('olhar_janela', undefined, 'seated'),
    resolveBodePoseAsset('direcionar_porta', undefined, 'seated')
  );

  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoRepouso, 'seated'), ASSETS.bodeSentadoRepousoFrente);
  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoSorriso, 'seated'), ASSETS.bodeSentadoSorrisoFrente);
  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoServindo, 'seated'), ASSETS.bodeSentadoServindoFrente);
  assert.equal(
    resolveBodeForegroundLayer(ASSETS.bodeSentadoServindoFerro, 'seated'),
    ASSETS.bodeSentadoServindoFerroFrente
  );
  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoBeber, 'seated'), ASSETS.bodeSentadoBeberFrente);
  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoJanela, 'seated'), ASSETS.bodeSentadoJanelaFrente);
  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoPorta, 'seated'), ASSETS.bodeSentadoPortaFrente);
  assert.equal(
    resolveBodeForegroundLayer(ASSETS.bodeSentadoManipulando, 'seated'),
    ASSETS.bodeSentadoManipulandoFrente
  );
  assert.equal(
    resolveBodeForegroundLayer(ASSETS.bodeSentadoManipulandoLivre, 'seated'),
    ASSETS.bodeSentadoManipulandoLivreFrente
  );
  assert.equal(resolveBodeForegroundLayer(ASSETS.bodeSentadoRepouso, 'standing'), null);

  // Contextual manipulation distinguishes cloth/napkin vs cloth-free open hands
  assert.equal(
    resolveContextualBodePoseAsset('manipular_objeto', '002', undefined, {
      stepId: 'm002_filtrar_luz',
      posture: 'seated',
    }),
    ASSETS.bodeSentadoManipulando
  );
  assert.equal(
    resolveContextualBodePoseAsset('manipular_objeto', '003', undefined, {
      stepId: 'm003_frasco_aberto',
      posture: 'seated',
    }),
    ASSETS.bodeSentadoManipulandoLivre
  );
  assert.equal(
    resolveContextualBodePoseAsset('manipular_objeto', '007', undefined, {
      stepId: 'm007_chave',
      posture: 'seated',
    }),
    ASSETS.bodeSentadoManipulandoLivre
  );

  // Cup 009 silent coffee service resolves to cast-iron kettle pose instead of copper kettle
  assert.equal(
    resolveContextualBodePoseAsset('servir_cafe', '009', undefined, { posture: 'seated' }),
    ASSETS.bodeSentadoServindoFerro
  );
  assert.equal(
    resolveContextualBodePoseAsset('servir_cafe', '001', undefined, { posture: 'seated' }),
    ASSETS.bodeSentadoServindo
  );
});

test('seated Bode framing aligns torso edge to TABLE_TOP_Y and gravity pour geometry eliminates diagonal trajectories', () => {
  const spriteTop = STAGE_H - SEATED_BODE_STAGE_RECT.bottom - SEATED_BODE_STAGE_RECT.height;
  assert.ok(spriteTop >= 60 && spriteTop <= 115, `Expected unclipped horn clearance, got spriteTop=${spriteTop}`);
  const torsoHorizonY = spriteTop + SEATED_BODE_STAGE_RECT.height * (772 / 840);
  assert.ok(
    Math.abs(torsoHorizonY - TABLE_TOP_Y) <= 2,
    `Expected seated torso horizon (${torsoHorizonY}) to align with table rear edge (${TABLE_TOP_Y})`
  );

  // Default player cup position: subtle bounded Bode lean + smooth cup alignment keeps gravity drop strictly vertical
  const playerCupStage = mapCupToStageCoords(415, 455);
  const playerMeniscus = { x: playerCupStage.x - 6, y: playerCupStage.y - 34 };
  const defaultPour = computePourServingGeometry(playerMeniscus, { kettleVariant: 'copper' });
  assert.ok(
    defaultPour.bodeShiftX >= MAX_BODE_SERVING_REACH_PX.min &&
      defaultPour.bodeShiftX <= MAX_BODE_SERVING_REACH_PX.max
  );
  assert.ok(Math.abs(defaultPour.targetMeniscus.x - defaultPour.spout.x) <= MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX + 1);
  assert.ok(defaultPour.targetMeniscus.y - defaultPour.spout.y >= 120);

  // Far-right dragged cup: Bode torso stays subtly bounded (never slides artificially) while cup aligns smoothly
  const farRightCup = mapCupToStageCoords(820, 455);
  const farRightMeniscus = { x: farRightCup.x - 6, y: farRightCup.y - 34 };
  const farRightPour = computePourServingGeometry(farRightMeniscus, { kettleVariant: 'copper' });
  assert.equal(farRightPour.bodeShiftX, MAX_BODE_SERVING_REACH_PX.max);
  assert.ok(farRightPour.cupAlignDx < 0);
  assert.ok(
    Math.abs(farRightPour.targetMeniscus.x - farRightPour.spout.x) <= MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX + 1
  );

  // 3-phase synchronized pour lifecycle: approaching aligns cup & Bode BEFORE stream appears; pouring tracks effective cup & steam; retreating resets cleanly
  const rawFarSteam = { x: farRightCup.x, y: farRightCup.y - 54 };
  const approachingState = resolvePourPhaseState('approaching', farRightMeniscus, rawFarSteam, farRightPour);
  assert.equal(approachingState.isActive, true);
  assert.equal(approachingState.showLiquidStream, false);
  assert.equal(approachingState.cupAlignDx, farRightPour.cupAlignDx);
  assert.equal(approachingState.effectiveSteamOrigin.x, rawFarSteam.x + farRightPour.cupAlignDx);

  const pouringState = resolvePourPhaseState('pouring', farRightMeniscus, rawFarSteam, farRightPour);
  assert.equal(pouringState.showLiquidStream, true);
  assert.equal(pouringState.effectiveMeniscus.x, farRightPour.targetMeniscus.x);
  assert.equal(pouringState.effectiveSteamOrigin.x, rawFarSteam.x + farRightPour.cupAlignDx);

  const retreatingState = resolvePourPhaseState('retreating', farRightMeniscus, rawFarSteam, farRightPour);
  assert.equal(retreatingState.isActive, true);
  assert.equal(retreatingState.showLiquidStream, false);
  assert.equal(retreatingState.cupAlignDx, 0);
  assert.equal(retreatingState.bodeShiftX, 0);
  assert.equal(retreatingState.effectiveSteamOrigin.x, rawFarSteam.x);

  // Cup 009 unified geometry: untouched second cup rests genuinely in front of the empty adult chair (not pulled near Bode)
  assert.ok(
    Math.abs(CUP_009_STAGE_GEOMETRY.secondCupCenter.x - CUP_009_STAGE_GEOMETRY.adultChairCenterX) <= 80,
    'Expected Cup 009 second cup to rest directly before the adult empty chair'
  );
  assert.ok(
    ASSETS.buleFerro009.endsWith('bule_ferro_009.webp'),
    'Expected dedicated resting iron kettle asset registered in ASSETS'
  );

  // Cup 009 silent iron-kettle pour uses CUP_009_STAGE_GEOMETRY with temporary alignment & gravity trajectory
  const pour009 = computePourServingGeometry(CUP_009_STAGE_GEOMETRY.secondCupMeniscus, {
    kettleVariant: 'iron',
    allowCupAlign: true,
  });
  const effective009DuringPour = getCup009EffectivePositions(pour009.cupAlignDx);
  assert.ok(pour009.cupAlignDx < 0, 'Expected Cup 009 second cup to align temporarily during service');
  assert.ok(Math.abs(pour009.targetMeniscus.x - pour009.spout.x) <= MAX_GRAVITY_POUR_HORIZONTAL_RUN_PX + 1);
  assert.ok(Math.abs(pour009.arc.left + pour009.arc.startX - pour009.spout.x) < 1.5);
  assert.ok(Math.abs(pour009.arc.left + pour009.arc.endX - effective009DuringPour.meniscus.x) < 1.5);
  assert.equal(
    effective009DuringPour.steamOrigin.x,
    CUP_009_STAGE_GEOMETRY.secondCupSteamOrigin.x + pour009.cupAlignDx
  );

  const spout = getSeatedKettleSpoutStagePos();
  const arc = computeDynamicPourArc(spout, playerMeniscus);
  assert.ok(arc.width >= 36 && arc.height >= 48);
  const distToPlayer = Math.hypot(arc.left + arc.endX - playerMeniscus.x, arc.top + arc.endY - playerMeniscus.y);
  const distToBodeCup = Math.hypot(arc.left + arc.endX - BODE_CUP_STAGE_POS.x, arc.top + arc.endY - BODE_CUP_STAGE_POS.y);
  assert.ok(distToPlayer < 2 && distToBodeCup > 120);
});
