import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import {
  ASSETS,
  resolveNextOpportunisticPreloadContexts,
  resolveRuntimeAssetUrl,
  resolveSceneAssetUrls,
} from './assets';
import {
  AUDIO_RETRY_BASE_COOLDOWN_MS,
  CafeAudioEngine,
  classifyAudioFetchFailure,
  MAX_AUDIO_LOAD_RETRIES,
  RECORDED_AUDIO_ASSETS,
} from './audio';
import {
  createDeparture002Snapshot,
  DEPARTURE_002_TOTAL_MS,
  evaluateDeparture002Timeline,
  resolveCup002ClothStained,
} from './departureStaging';
import { setClothCoverageIn002, toggleClothFilterIn002 } from './mornings';
import { AUTHORIAL_PENDING_RESOLUTIONS } from './morningsPortal1Late';
import {
  buildShareCardPayload,
  executeNativeShareOrFallback,
  isShareAbortError,
} from './shareCard';
import {
  ACTIVE_SLOT_KEY,
  createInitialWorldState,
  deleteSaveSlot,
  hydrateWorldState,
  loadWorldFromSlot,
  saveWorldToSlot,
} from './storage';
import { DESVELAMENTO_I_EXILIO_BLOCKS } from './anatomiaInvisivel';
import {
  createBlankPaperSheet,
  exportFullPersonalBackupAsJson,
  exportPersonalWritingsAsJson,
  exportPersonalWritingsAsText,
  foldPaperSheet,
  placePaperInEnvelope,
  resolveAutomaticUltimoGoleOnCupClose,
  ULTIMO_GOLE_EPISODES,
  saveSealedLetter007,
  SEALED_LETTER_PRIVACY_DISCLOSURE,
  sealEnvelopeWithWax,
  upsertPersonalWritingPage,
  writeOnPaperSheet,
} from './ultimoGole';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump: () => Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

// ============================================================================
// ITEM 33 — ADDITIONAL DATA-LOSS & ACTIVE-POINTER ISOLATION CHECKS
// ============================================================================

test('V44 Item 33: Failure writing ACTIVE_SLOT_KEY never corrupts saved slot, and deleting active slot never overwrites another slot', () => {
  const baseStorage = createMemoryStorage();
  const w1 = upsertPersonalWritingPage(createInitialWorldState(), {
    id: 'p_slot1',
    title: 'Primeiro Caderno',
    episodeId: '002',
    body: 'Texto exclusivo do slot 1',
  });
  const w2 = upsertPersonalWritingPage(createInitialWorldState(), {
    id: 'p_slot2',
    title: 'Segundo Caderno',
    episodeId: '004',
    body: 'Texto exclusivo do slot 2',
  });

  assert.equal(saveWorldToSlot('slot_1', w1, { label: 'Caderno I', storage: baseStorage }).ok, true);
  assert.equal(saveWorldToSlot('slot_2', w2, { label: 'Caderno II', storage: baseStorage }).ok, true);

  // Failure writing ACTIVE_SLOT_KEY while saving slot_1
  const failActivePointerStorage: StorageLike = {
    getItem: (k) => baseStorage.getItem(k),
    removeItem: (k) => baseStorage.removeItem?.(k),
    setItem: (k, v) => {
      if (k === ACTIVE_SLOT_KEY) {
        throw new Error('ActivePointerBlocked');
      }
      baseStorage.setItem(k, v);
    },
  };

  const updatedW1 = upsertPersonalWritingPage(w1, {
    id: 'p_slot1_v2',
    title: 'Segundo registro',
    episodeId: '002',
    body: 'Continuidade preservada mesmo sem ponteiro ativo',
  });
  const saveRes = saveWorldToSlot('slot_1', updatedW1, {
    label: 'Caderno I',
    storage: failActivePointerStorage,
  });
  // Atomic rollback: failing ACTIVE_SLOT_KEY rolls back cleanly without corrupting slot_1 or slot_2
  assert.equal(saveRes.ok, false);
  assert.equal(saveRes.status, 'failed_preserved');
  assert.equal(saveRes.recoveryVerified, true);
  const loaded1 = loadWorldFromSlot('slot_1', baseStorage);
  assert.equal(loaded1.ok, true);
  assert.equal(
    loaded1.state?.personalNotebook.writings.some((p) => p.id === 'p_slot1'),
    true
  );
  const loaded2 = loadWorldFromSlot('slot_2', baseStorage);
  assert.equal(loaded2.ok, true);
  assert.equal(
    loaded2.state?.personalNotebook.writings.some((p) => p.id === 'p_slot2'),
    true
  );

  // Deleting active slot_1 leaves slot_2 completely intact and unoverwritten
  baseStorage.setItem(ACTIVE_SLOT_KEY, 'slot_1');
  const delRes = deleteSaveSlot('slot_1', baseStorage);
  assert.equal(delRes.ok, true);
  const check2AfterDelete = loadWorldFromSlot('slot_2', baseStorage);
  assert.equal(check2AfterDelete.ok, true);
  assert.equal(
    check2AfterDelete.state?.personalNotebook.writings.some((p) => p.id === 'p_slot2'),
    true
  );
  assert.equal(
    check2AfterDelete.state?.personalNotebook.writings.some((p) => p.id === 'p_slot1'),
    false
  );
});

// ============================================================================
// ITEM 34 — BODE & PANO NA 002 (ALCANCE ANATÔMICO, POSTURA E CONTATO REAL)
// ============================================================================

test('V44 Items 22, 23 & 34: Cup 002 Bode departure keeps arm reach strictly within coherent anatomical bounds across ALL coverages (0..1), transitions standing->seated smoothly, maintains 0px contact during grasp/fold, and releases explicitly', () => {
  const coverages = [0.0, 0.25, 0.45, 0.55, 0.8, 1.0];

  for (const cov of coverages) {
    const world = createInitialWorldState();
    world.dramaturgia.activeEpisodeId = '002';
    world.dramaturgia.sceneRuntime.clothStained = true;
    world.encounter002.clothCoverage = cov;
    world.encounter002.clothOnLamp = cov >= 0.55;

    const snap = createDeparture002Snapshot(world);
    let prevCoverage = cov;
    let prevPostureProgress = cov >= 0.55 ? 0 : 1;
    let prevShoulderY: number | null = null;
    let sawActiveFoldContact = false;
    let sawExplicitRelease = false;

    for (let t = 0; t <= DEPARTURE_002_TOTAL_MS; t += 20) {
      const g = evaluateDeparture002Timeline(snap, t, false);

      // 1. Arm stretch NEVER exceeds coherent anatomical bounds (previously reached ~1.46!)
      assert.ok(
        g.armStretchRatio <= 1.02,
        `Coverage ${cov} at t=${t}ms: armStretchRatio=${g.armStretchRatio} exceeded anatomical bound 1.02`
      );

      // 2. Cloth NEVER moves before contact (`approach`)
      if (g.phase === 'approach') {
        assert.equal(g.clothX, snap.clothStartPos.x);
        assert.equal(g.clothY, snap.clothStartPos.y);
        assert.equal(g.effectiveClothCoverage, Number(cov.toFixed(3)));
        assert.equal(g.handContactEstablished, false);
      }

      // 3. Whenever contact is claimed, hand is locked 0.0px onto the visible grasp point
      if (g.handContactEstablished) {
        assert.equal(
          g.handToVisibleClothGapPx,
          0,
          `Coverage ${cov} at t=${t}ms (${g.phase}): claimed contact with gap ${g.handToVisibleClothGapPx}px`
        );
        assert.equal(g.handPose, 'grasp');
        if (g.phase === 'fold') sawActiveFoldContact = true;
      }

      // 4. Lighting/coverage decreases monotonically while cloth descends
      assert.ok(
        g.effectiveClothCoverage <= prevCoverage + 0.001,
        `Coverage ${cov} at t=${t}ms: effectiveClothCoverage rose from ${prevCoverage} to ${g.effectiveClothCoverage}`
      );
      prevCoverage = g.effectiveClothCoverage;

      // 5. Posture transition standing -> seated is smooth & monotonic with no abrupt shoulder teleport
      assert.ok(g.postureTransitionProgress >= prevPostureProgress - 0.001);
      prevPostureProgress = g.postureTransitionProgress;
      assert.equal(
        Number((g.standingPostureWeight + g.seatedPostureWeight).toFixed(3)),
        1,
        'Posture weights must sum to 1.000'
      );
      if (prevShoulderY !== null) {
        assert.ok(
          Math.abs(g.shoulderAnchor.y - prevShoulderY) <= 22,
          `Coverage ${cov} at t=${t}ms: abrupt shoulder Y jump (${prevShoulderY} -> ${g.shoulderAnchor.y})`
        );
      }
      prevShoulderY = g.shoulderAnchor.y;

      // 6. Explicit release after active fold: never claims contact while withdrawing!
      if (g.phase === 'fold' && !g.handContactEstablished) {
        sawExplicitRelease = true;
        assert.equal(g.handPose, 'rest');
      }
    }

    assert.equal(sawActiveFoldContact, true, `Coverage ${cov}: expected active fold contact`);
    assert.equal(sawExplicitRelease, true, `Coverage ${cov}: expected explicit hand release during late fold`);

    // Elevated lamp starts standing, ends fully seated for table folding and settlement
    const gStart = evaluateDeparture002Timeline(snap, 0, false);
    const gFoldMid = evaluateDeparture002Timeline(snap, 1050, false);
    const gEnd = evaluateDeparture002Timeline(snap, DEPARTURE_002_TOTAL_MS, false);
    if (cov >= 0.55) {
      assert.equal(gStart.bodePosture, 'standing');
      assert.equal(gStart.standingPostureWeight, 1);
      assert.equal(gFoldMid.bodePosture, 'seated');
      assert.equal(gFoldMid.seatedPostureWeight, 1);
    } else {
      assert.equal(gStart.bodePosture, 'seated');
      assert.equal(gFoldMid.bodePosture, 'seated');
    }
    assert.equal(gEnd.completed, true);
    assert.equal(gEnd.bodePosture, 'seated');
    assert.equal(gEnd.handContactEstablished, false);
    assert.equal(gEnd.handPose, 'rest');
    assert.equal(gEnd.handOpacity, 0);
  }
});

// ============================================================================
// ITEM 24 & 34 — AUTORIDADE ÚNICA DA MANCHA NA 002
// ============================================================================

test('V44 Items 24 & 34: Morning 002 and Departure 002 share ONE stain authority (resolveCup002ClothStained) without premature fabrication', () => {
  // 1. Fresh Morning 002 with high cloth coverage BEFORE legitimate stain event -> NO stain in morning OR departure!
  const unstainedHigh = createInitialWorldState();
  unstainedHigh.dramaturgia.activeEpisodeId = '002';
  unstainedHigh.encounter002.clothCoverage = 0.85;
  unstainedHigh.encounter002.clothOnLamp = true;
  unstainedHigh.dramaturgia.sceneRuntime.clothStained = false;

  assert.equal(resolveCup002ClothStained(unstainedHigh), false);
  const unstainedSnap = createDeparture002Snapshot(unstainedHigh);
  assert.equal(unstainedSnap.hasStain, false);
  assert.equal(evaluateDeparture002Timeline(unstainedSnap, 1100, false).stainOpacity, 0);

  // 2. Early cloth drag before filtering discovery does NOT fabricate stain
  const earlyDrag = setClothCoverageIn002(
    {
      ...createInitialWorldState(),
      dramaturgia: { ...createInitialWorldState().dramaturgia, activeEpisodeId: '002' },
    },
    0.72,
    { allowStepAdvance: true }
  );
  assert.equal(resolveCup002ClothStained(earlyDrag.world), false);
  assert.equal(createDeparture002Snapshot(earlyDrag.world).hasStain, false);

  // 3. Legitimate lamp filtering records clothStained = true -> preserved identically in Morning & Departure!
  const readyForFilter = createInitialWorldState();
  readyForFilter.dramaturgia.activeEpisodeId = '002';
  readyForFilter.encounter002.stepId = 'm002_explorar_colher';
  const filtered = toggleClothFilterIn002(readyForFilter, false);
  assert.equal(resolveCup002ClothStained(filtered.world), true);
  const stainedSnap = createDeparture002Snapshot(filtered.world);
  assert.equal(stainedSnap.hasStain, true);
  assert.ok(evaluateDeparture002Timeline(stainedSnap, 1100, false).stainOpacity > 0.4);

  // 4. Legacy save compatibility: older save with hadFilteredLamp=true and omitted clothStained hydrates cleanly,
  //    while explicit clothStained=false is never overwritten!
  const legacyRaw = JSON.parse(JSON.stringify(createInitialWorldState())) as Record<string, unknown>;
  const legacyDram = legacyRaw.dramaturgia as { sceneRuntime: Record<string, unknown> };
  delete legacyDram.sceneRuntime.clothStained;
  (legacyRaw.encounter002 as Record<string, unknown>).hadFilteredLamp = true;
  const hydratedLegacy = hydrateWorldState(legacyRaw);
  assert.equal(resolveCup002ClothStained(hydratedLegacy), true);

  const explicitFalse = hydrateWorldState({
    ...createInitialWorldState(),
    encounter002: { ...createInitialWorldState().encounter002, hadFilteredLamp: true },
    dramaturgia: {
      ...createInitialWorldState().dramaturgia,
      sceneRuntime: { ...createInitialWorldState().dramaturgia.sceneRuntime, clothStained: false },
    },
  });
  assert.equal(resolveCup002ClothStained(explicitFalse), false);
});

// ============================================================================
// ITEMS 20, 21 & 34 — PRIVACIDADE DO CADERNO E CANCELAMENTO DO COMPARTILHAMENTO
// ============================================================================

test('V44 Items 20, 21 & 34: Canceling native share (AbortError) never triggers automatic download or copy, unavailable share preserves download fallback, and sealed letters stay protected', async () => {
  const abortDomError = Object.assign(new Error('Share canceled by user'), { name: 'AbortError' });
  const abortCodeError = { code: 20 };
  const notAllowedError = Object.assign(new Error('Blocked in iframe'), { name: 'NotAllowedError' });

  assert.equal(isShareAbortError(abortDomError), true);
  assert.equal(isShareAbortError(abortCodeError), true);
  assert.equal(isShareAbortError(notAllowedError), false);
  assert.equal(isShareAbortError(null), false);

  const fakeBlob = new Blob(['png-bytes'], { type: 'image/png' });
  const fakeFile = { name: 'card.png' } as File;

  // 1. User cancels Web Share -> MUST return 'cancelled' and NEVER call triggerDownload!
  let downloadsOnCancel = 0;
  const cancelRes = await executeNativeShareOrFallback(
    {
      blob: fakeBlob,
      filename: 'cafe-com-o-bode-002.png',
      title: 'Café com o Bode — Xícara 002',
      text: '“Frase autoral”',
      preferNativeShare: true,
    },
    {
      share: async () => {
        throw abortDomError;
      },
      canShare: () => true,
      createFile: () => fakeFile,
      triggerDownload: () => {
        downloadsOnCancel += 1;
        return true;
      },
    }
  );
  assert.equal(cancelRes, 'cancelled');
  assert.equal(downloadsOnCancel, 0);

  // 2. Web Share unavailable -> preserves existing local download fallback
  let downloadsOnUnavailable = 0;
  const fallbackRes = await executeNativeShareOrFallback(
    {
      blob: fakeBlob,
      filename: 'cafe-com-o-bode-002.png',
      title: 'Café com o Bode — Xícara 002',
      text: '“Frase autoral”',
      preferNativeShare: true,
    },
    {
      share: undefined,
      canShare: undefined,
      createFile: () => fakeFile,
      triggerDownload: () => {
        downloadsOnUnavailable += 1;
        return true;
      },
    }
  );
  assert.equal(fallbackRes, 'downloaded');
  assert.equal(downloadsOnUnavailable, 1);

  // 3. Sealed personal letters remain excluded from TXT/JSON standard exports & public share cards,
  //    while exportFullPersonalBackupAsJson remains explicitly separate, and privacy disclosure stays honest
  let w = createInitialWorldState();
  let letter = createBlankPaperSheet('Carta lacrada 007');
  letter = writeOnPaperSheet(letter, { frontBody: 'SEGREDO_PRIVADO_NUNCA_VAZAR_EM_CARTAO' });
  letter = foldPaperSheet(letter);
  letter = placePaperInEnvelope(letter);
  letter = sealEnvelopeWithWax(letter, 'bordo');
  w = saveSealedLetter007(w, letter, 'porta');

  const txtExport = exportPersonalWritingsAsText(w);
  const jsonExport = exportPersonalWritingsAsJson(w);
  const fullBackup = exportFullPersonalBackupAsJson(w);
  const sharePayload = buildShareCardPayload(w, '007');

  assert.equal(txtExport.includes('SEGREDO_PRIVADO_NUNCA_VAZAR_EM_CARTAO'), false);
  assert.equal(jsonExport.includes('SEGREDO_PRIVADO_NUNCA_VAZAR_EM_CARTAO'), false);
  assert.equal(JSON.stringify(sharePayload).includes('SEGREDO_PRIVADO_NUNCA_VAZAR_EM_CARTAO'), false);
  assert.equal(fullBackup.includes('SEGREDO_PRIVADO_NUNCA_VAZAR_EM_CARTAO'), true);
  assert.ok(
    SEALED_LETTER_PRIVACY_DISCLOSURE.toLowerCase().includes('criptografia'),
    'Privacy disclosure must explicitly clarify that the wax seal is narrative/UI protection, not encryption'
  );
});

// ============================================================================
// ITEMS 25, 26, 27, 28, 30 & 34 — RECURSOS, PRÉ-CARREGAMENTO, ÁUDIO E CAMINHOS
// ============================================================================

test('V44 Items 26 & 34: Opportunistic preloading targets only the current or immediate next morning without preloading all of Nigredo', () => {
  // During interval after Cup 001 -> warms home + Cup 002 specifically (not 016 or ruptura_1!)
  const after001 = resolveNextOpportunisticPreloadContexts({
    screen: 'interval',
    activeEpisodeId: '001',
    pendingNextEpisodeId: '002',
  });
  assert.deepEqual(after001, ['home', '002']);

  const urls002 = resolveSceneAssetUrls('002');
  assert.ok(urls002.includes(ASSETS.pano002Luminaria));
  assert.ok(urls002.includes(ASSETS.bodeEmPeAtuacaoBase));
  assert.equal(urls002.includes(ASSETS.poraoDegraus016), false);
  assert.equal(urls002.includes(ASSETS.espelhoPoraoR1), false);

  // During arrival for Cup 006 -> warms Cup 006 specifically
  const arrival006 = resolveNextOpportunisticPreloadContexts({
    screen: 'arrival',
    activeEpisodeId: '006',
  });
  assert.deepEqual(arrival006, ['006']);
  const urls006 = resolveSceneAssetUrls('006');
  assert.ok(urls006.includes(ASSETS.pires006));
  assert.ok(urls006.includes(ASSETS.vitrola006));
  assert.equal(urls006.includes(ASSETS.facaLimpa015), false);
});

test('V44 Items 27 & 34: Temporary audio failure allows bounded retry with cooldown and recovers cleanly, while permanent 404 stops retrying', async () => {
  assert.equal(classifyAudioFetchFailure({ status: 503 }).state, 'temporary_failure');
  assert.equal(classifyAudioFetchFailure({ status: 429 }).state, 'temporary_failure');
  assert.equal(classifyAudioFetchFailure({ error: new TypeError('Failed to fetch') }).state, 'temporary_failure');
  assert.equal(classifyAudioFetchFailure({ status: 404 }).state, 'permanently_unavailable');
  assert.equal(classifyAudioFetchFailure({ contentType: 'text/html' }).state, 'permanently_unavailable');
  assert.equal(classifyAudioFetchFailure({ decodeFailed: true }).state, 'permanently_unavailable');

  const engine = new CafeAudioEngine();
  const originalFetch = globalThis.fetch;
  let clothAttempts = 0;
  let missingAttempts = 0;

  try {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('sfx_cloth_gather.mp3')) {
        clothAttempts += 1;
        if (clothAttempts === 1) {
          throw new TypeError('Temporary network drop');
        }
        return new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      }
      if (url.endsWith('sfx_cork_pop.mp3')) {
        missingAttempts += 1;
        return new Response('Not Found', { status: 404 });
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof fetch;

    const t0 = 10_000;
    // First attempt: cloth hits temporary network drop, cork hits 404 permanent failure
    const r1 = await engine.preloadPortal1Audio({
      keys: ['sfx_cloth_gather', 'sfx_cork_pop'],
      nowMs: t0,
    });
    assert.equal(r1.sfx_cloth_gather, false);
    assert.equal(r1.sfx_cork_pop, false);
    assert.equal(engine.getRecordedAudioStatus().loadStates.sfx_cloth_gather, 'temporary_failure');
    assert.equal(engine.getRecordedAudioStatus().loadStates.sfx_cork_pop, 'permanently_unavailable');
    assert.equal(clothAttempts, 1);
    assert.equal(missingAttempts, 1);

    // Immediate retry before cooldown elapses -> does NOT spam network!
    await engine.preloadPortal1Audio({
      keys: ['sfx_cloth_gather', 'sfx_cork_pop'],
      nowMs: t0 + 200,
    });
    assert.equal(clothAttempts, 1);
    assert.equal(missingAttempts, 1);

    // Retry after cooldown -> cloth retries and recovers to 'loaded', while permanent 404 never retries!
    const r2 = await engine.preloadPortal1Audio({
      keys: ['sfx_cloth_gather', 'sfx_cork_pop'],
      nowMs: t0 + AUDIO_RETRY_BASE_COOLDOWN_MS + 50,
    });
    assert.equal(r2.sfx_cloth_gather, true);
    assert.equal(r2.sfx_cork_pop, false);
    assert.equal(clothAttempts, 2);
    assert.equal(missingAttempts, 1);
    assert.equal(engine.getRecordedAudioStatus().loadStates.sfx_cloth_gather, 'loaded');
    assert.equal(engine.getRecordedAudioStatus().loadStates.sfx_cork_pop, 'permanently_unavailable');

    // Bounded retries check: repeated temporary failures stop at MAX_AUDIO_LOAD_RETRIES
    const engine2 = new CafeAudioEngine();
    let failCount = 0;
    globalThis.fetch = (async () => {
      failCount += 1;
      return new Response('Service Unavailable', { status: 503 });
    }) as typeof fetch;
    for (let i = 0; i < MAX_AUDIO_LOAD_RETRIES + 3; i++) {
      await engine2.preloadPortal1Audio({
        keys: ['sfx_silver_touch'],
        nowMs: t0 + i * 20_000,
      });
    }
    assert.equal(failCount, MAX_AUDIO_LOAD_RETRIES);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('V44 Items 25, 28 & 30: Asset URL resolution works at root and subdirectory bases, all 31 audio files remain intact, and Cup 016 editorial status is preserved honestly', () => {
  // Root & dev base
  assert.equal(
    resolveRuntimeAssetUrl('/assets/runtime/objetos/pano.webp', '/'),
    '/assets/runtime/objetos/pano.webp'
  );
  // Relative production build base ('./') — works at domain root AND any subdirectory
  assert.equal(
    resolveRuntimeAssetUrl('/assets/runtime/objetos/pano.webp', './'),
    './assets/runtime/objetos/pano.webp'
  );
  // Explicit subdirectory hosting base
  assert.equal(
    resolveRuntimeAssetUrl('/assets/runtime/audio/ambience_rain_street.mp3', '/cafe-com-o-bode/'),
    '/cafe-com-o-bode/assets/runtime/audio/ambience_rain_street.mp3'
  );

  // All 31 audio files remain intact on disk
  const audioDir = path.resolve(process.cwd(), 'public/assets/runtime/audio');
  const mp3Files = fs.readdirSync(audioDir).filter((f) => f.endsWith('.mp3'));
  assert.equal(mp3Files.length, 31);
  assert.equal(Object.keys(RECORDED_AUDIO_ASSETS).length, 28);

  // Cup 016 cellar cloth authorial resolution remains transparently recorded without fabrication
  const pending016 = AUTHORIAL_PENDING_RESOLUTIONS.find(
    (entry) => entry.id === 'cup_016_cellar_cloth_origin'
  );
  assert.ok(pending016);
  assert.equal(pending016.status, 'pending_authorial_manuscript_confirmation');
});

test('Revised O Exílio manuscript & automatic O Último Gole on cup close', () => {
  // 1. Opening framing paragraph + separator + key revised passages + closing framing paragraphs
  assert.equal(DESVELAMENTO_I_EXILIO_BLOCKS[0].kind, 'italic');
  assert.equal(
    DESVELAMENTO_I_EXILIO_BLOCKS[0].text,
    'Depois do espelho, o Bode cobriu o vidro com o pano e foi lavar as xícaras. Não serviu café. Quando voltei à mesa, havia folhas dobradas sob o pires da xícara marcada. A letra era inclinada, firme, sem pressa. Não estava escrito que eram para mim. Também não estava escrito que não eram.'
  );
  assert.equal(DESVELAMENTO_I_EXILIO_BLOCKS[1].kind, 'separator');

  const texts = DESVELAMENTO_I_EXILIO_BLOCKS.filter((b) => b.kind !== 'separator').map((b) => b.text);
  assert.ok(texts.includes('Antes da sorte, havia dois bodes.'));
  assert.ok(
    texts.some((t) =>
      t.includes('O que aquela casa não soube acolher, a criança aprendeu a condenar em si.')
    )
  );
  assert.ok(texts.includes('Havia ali um bem que você ainda não sabia fazer.'));
  assert.ok(texts.includes('Não devolva ao animal a ferida como se ela fosse seu nome.'));
  assert.ok(
    texts.includes(
      'Quem ficou no porão precisa aprender a viver na casa. E a casa, que se acostumou à sua ausência, também precisa aprender a recebê-lo.'
    )
  );
  assert.ok(texts.includes('Uma prisão também pode ser muito bem arrumada.'));

  const n = DESVELAMENTO_I_EXILIO_BLOCKS.length;
  assert.equal(DESVELAMENTO_I_EXILIO_BLOCKS[n - 3].kind, 'separator');
  const penultimate = DESVELAMENTO_I_EXILIO_BLOCKS[n - 2];
  assert.equal(penultimate.kind, 'italic');
  assert.equal(
    penultimate.text,
    'Dobrei as folhas e guardei-as no bolso do casaco. O Bode continuava lavando as xícaras, de costas para mim. Na saída, percebi que tinha alinhado a cadeira à mesa antes de ir embora.'
  );
  const last = DESVELAMENTO_I_EXILIO_BLOCKS[n - 1];
  assert.equal(last.kind, 'italic');
  assert.equal(
    last.text,
    'Na manhã seguinte, tentei colocar cada coisa no lugar. Foi assim que descobri o tamanho do meu medo.'
  );

  // 2. Automatic O Último Gole resolution on cup close
  const seated = createInitialWorldState();
  assert.equal(resolveAutomaticUltimoGoleOnCupClose(seated), null);

  for (const ep of ULTIMO_GOLE_EPISODES) {
    const closing = createInitialWorldState();
    closing.visit = {
      ...closing.visit,
      episodeId: ep,
      phase: 'departed',
      farewellCompleted: true,
      intervalStage: 'home',
      homeMoment: 'mesa_luminaria',
    };
    assert.equal(resolveAutomaticUltimoGoleOnCupClose(closing), ep);
  }

  for (const ep of ['011', '012', '013', '014', '015', '016', '017', 'ruptura_1'] as const) {
    const closingLate = createInitialWorldState();
    closingLate.visit = {
      ...closingLate.visit,
      episodeId: ep,
      phase: 'departed',
      farewellCompleted: true,
      intervalStage: 'home',
      homeMoment: 'mesa_luminaria',
    };
    assert.equal(resolveAutomaticUltimoGoleOnCupClose(closingLate), null);
  }
});
