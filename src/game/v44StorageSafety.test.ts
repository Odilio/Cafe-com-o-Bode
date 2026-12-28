import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_SLOT_KEY,
  createInitialWorldState,
  CROSS_TAB_CONFLICT_MESSAGE,
  deleteSaveSlot,
  getActiveSlotId,
  getNextAvailableSlotId,
  getNextAvailableSlotIdFromStorage,
  getStorageCoordinationMode,
  inspectAllSaveSlots,
  isStorageAvailable,
  isValidSaveSlotId,
  LEGACY_STORAGE_KEY_V3,
  listSaveSlots,
  loadWorldFromSlot,
  loadWorldState,
  resolveContinueLatestDecision,
  restartCurrentScenePreservingPersonalHistory,
  runWithStorageLock,
  SAVE_BACKUP_SUFFIX,
  SAVE_INDEX_BACKUP_KEY,
  SAVE_SLOT_PREFIX,
  SAVE_SLOTS_INDEX_KEY,
  saveWorldToSlot,
  setActiveSlotId,
  STORAGE_KEY,
  validatePersistedWorldRecord,
  VALID_SAVE_SLOT_IDS,
} from './storage';
import type { StorageLike } from './settings';
import {
  deletePersonalWritingPage,
  saveSealedLetter007,
  setUltimoGoleDraft,
  upsertPersonalWritingPage,
} from './ultimoGole';
import { saveAnatomiaReadingAnchor } from './anatomiaInvisivel';
import { enterCafeIntoEncounter001, moveCupInEncounter001 } from './encounter001';
import { WorldState } from './types';

function createMemoryStorage(initial?: Record<string, string>): StorageLike & {
  dump: () => Record<string, string>;
  map: Map<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    map,
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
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

function createRichWorld(labelNote: string, episodeId: WorldState['dramaturgia']['activeEpisodeId'] = '003'): WorldState {
  let world = createInitialWorldState();
  world = enterCafeIntoEncounter001(world).world;
  world = {
    ...world,
    dramaturgia: {
      ...world.dramaturgia,
      activeEpisodeId: episodeId,
      completedEpisodes: ['001', '002'],
    },
  };
  world = upsertPersonalWritingPage(world, {
    id: 'page_personal_test',
    title: 'Notas da Manhã',
    episodeId: '001',
    body: labelNote,
  });
  world = setUltimoGoleDraft(world, '003', {
    jarLabel: 'O que não cabe',
    jarDetail: 'Rascunho preservado no frasco',
  } as never);
  world = saveSealedLetter007(world, {
    paper: {
      frontText: 'Carta selada íntima que não deve se perder',
      backText: '',
      strokes: [],
      folded: true,
      inEnvelope: true,
      sealed: true,
      torn: false,
      side: 'front',
    },
    title: 'Carta Selada',
  } as never);
  world = saveAnatomiaReadingAnchor(world, 'anatomia_exilio', {
    blockIndex: 4,
    offsetRatio: 0.42,
    scrollRatio: 0.58,
  });
  return world;
}

// ============================================================================
// PARTE I — SEGURANÇA DAS PARTIDAS (Itens 1–4)
// ============================================================================

test('V44 Item 1: Distinguishes integrity from compatibility and never fabricates a campaign from {}, [], partial or invalid JSON', () => {
  const storage = createMemoryStorage();
  const slotKey = `${SAVE_SLOT_PREFIX}slot_1`;

  // {}, [], null-ish, primitive, partial, invalid JSON must ALL be classified as incomplete_or_corrupted
  const badPayloads = [
    '{}',
    '[]',
    '"texto"',
    '42',
    '{not valid json',
    JSON.stringify({ version: 1 }),
    JSON.stringify({ dramaturgia: { activeEpisodeId: '999_unknown' } }),
    JSON.stringify({ dramaturgia: {} }),
    JSON.stringify({ __slotPointer: true, slotId: 'slot_1' }),
  ];

  for (const raw of badPayloads) {
    const check = validatePersistedWorldRecord(raw, { expectedSlotId: 'slot_1' });
    assert.equal(check.kind, 'incomplete_or_corrupted', `Expected incomplete_or_corrupted for ${raw}`);
    storage.setItem(slotKey, raw);
    const loaded = loadWorldFromSlot('slot_1', storage);
    assert.equal(loaded.ok, false, `loadWorldFromSlot MUST NOT fabricate a new Cup 001 world for ${raw}`);
    assert.equal(loaded.state, undefined);
    assert.equal(loaded.integrity, 'incomplete_or_corrupted');
    // Raw corrupted payload MUST remain preserved untouched
    assert.equal(storage.getItem(slotKey), raw);
  }

  // Intact current save -> intact_current
  const rich = createRichWorld('Escrito íntegro atual');
  const saved = saveWorldToSlot('slot_2', rich, { label: 'Caderno II', storage });
  assert.equal(saved.ok, true);
  const currentCheck = validatePersistedWorldRecord(storage.getItem(`${SAVE_SLOT_PREFIX}slot_2`), {
    expectedSlotId: 'slot_2',
  });
  assert.equal(currentCheck.kind, 'intact_current');

  // Campaign/slot mismatch check
  const mismatchCheck = validatePersistedWorldRecord(storage.getItem(`${SAVE_SLOT_PREFIX}slot_2`), {
    expectedSlotId: 'slot_4',
  });
  assert.equal(mismatchCheck.kind, 'campaign_mismatch');

  // Compatible legacy save (pre-saveMeta valid WorldState structure) -> compatible_legacy & loads cleanly!
  const legacyObj = createRichWorld('Escrito legado compatível', '002');
  const legacyClone: Record<string, unknown> = JSON.parse(JSON.stringify(legacyObj));
  delete legacyClone.saveMeta;
  const legacyRaw = JSON.stringify(legacyClone);
  const legacyCheck = validatePersistedWorldRecord(legacyRaw, { expectedSlotId: 'slot_3' });
  assert.equal(legacyCheck.kind, 'compatible_legacy');
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_3`, legacyRaw);
  const loadedLegacy = loadWorldFromSlot('slot_3', storage);
  assert.equal(loadedLegacy.ok, true);
  assert.equal(loadedLegacy.integrity, 'compatible_legacy');
  assert.equal(loadedLegacy.state?.dramaturgia.activeEpisodeId, '002');
  assert.equal(loadedLegacy.state?.personalNotebook.writings[0]?.body, 'Escrito legado compatível');
});

test('V44 Item 2: Recovers intact backup preserving writings, drafts, seals & reading position; preserves raw data when unrecoverable', () => {
  const storage = createMemoryStorage();
  const rich = createRichWorld('Memória preservada na cópia de segurança');
  assert.equal(saveWorldToSlot('slot_1', rich, { label: 'Caderno I', storage }).ok, true);
  // Second save creates the backup copy of revision 1
  const updated = upsertPersonalWritingPage(rich, {
    id: 'page_second',
    title: 'Segunda página',
    episodeId: '003',
    body: 'Segunda página salva',
  });
  assert.equal(saveWorldToSlot('slot_1', updated, { label: 'Caderno I', storage }).ok, true);

  // Corrupt primary with "{}" (which hydrateWorldState used to silently accept as a brand-new Cup 001 game!)
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_1`, '{}');

  const recovered = loadWorldFromSlot('slot_1', storage);
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recoveredFromBackup, true);
  assert.equal(recovered.state?.dramaturgia.activeEpisodeId, '003');
  assert.deepEqual(recovered.state?.dramaturgia.completedEpisodes, ['001', '002']);
  assert.equal(recovered.state?.personalNotebook.writings[0]?.body, 'Memória preservada na cópia de segurança');
  assert.ok(recovered.state?.personalNotebook.draftsByEpisode?.['003']);
  assert.ok(recovered.state?.personalNotebook.sealedLetter007);
  assert.equal(recovered.state?.personalNotebook.anatomiaReadingAnchors?.anatomia_exilio?.blockIndex, 4);

  // Now corrupt BOTH primary and backup -> MUST fail clearly, preserve raw strings, NEVER create Cup 001!
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_1`, '{"broken":true}');
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_1${SAVE_BACKUP_SUFFIX}`, '[]');
  const unrecoverable = loadWorldFromSlot('slot_1', storage);
  assert.equal(unrecoverable.ok, false);
  assert.equal(unrecoverable.state, undefined);
  assert.equal(unrecoverable.rawCorruptedPreserved, true);
  assert.equal(storage.getItem(`${SAVE_SLOT_PREFIX}slot_1`), '{"broken":true}');
  assert.equal(storage.getItem(`${SAVE_SLOT_PREFIX}slot_1${SAVE_BACKUP_SUFFIX}`), '[]');
});

test('V44 Items 3 & 4: Never overwrites an intact backup with a corrupted primary and computes honest recoveryVerified across all write failures', () => {
  const base = createRichWorld('Versão íntegra do backup');
  const storage = createMemoryStorage();
  assert.equal(saveWorldToSlot('slot_1', base, { label: 'Caderno I', storage }).ok, true);
  const intactBackupRaw = storage.getItem(`${SAVE_SLOT_PREFIX}slot_1`)!;
  // Put intact copy in backup and corrupt primary BEFORE next save!
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_1${SAVE_BACKUP_SUFFIX}`, intactBackupRaw);
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_1`, '{CORRUPTED_PRIMARY');

  // Inject failure on primary write -> backup MUST NOT be overwritten with '{CORRUPTED_PRIMARY'!
  const failPrimaryStorage: StorageLike = {
    getItem: (k) => storage.getItem(k),
    removeItem: (k) => storage.removeItem?.(k),
    setItem: (k, v) => {
      if (k === `${SAVE_SLOT_PREFIX}slot_1`) {
        throw new Error('QuotaExceededError');
      }
      storage.setItem(k, v);
    },
  };

  const nextWorld = createRichWorld('Nova tentativa de salvar');
  const failed = saveWorldToSlot('slot_1', nextWorld, {
    label: 'Caderno I',
    storage: failPrimaryStorage,
    allowOverwriteDifferentCampaign: true,
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.status, 'failed_preserved');
  assert.equal(failed.recoveryVerified, true);
  // Backup MUST still hold the intact copy, NOT '{CORRUPTED_PRIMARY'!
  assert.equal(storage.getItem(`${SAVE_SLOT_PREFIX}slot_1${SAVE_BACKUP_SUFFIX}`), intactBackupRaw);
  const recovered = loadWorldFromSlot('slot_1', storage);
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recoveredFromBackup, true);
  assert.equal(recovered.state?.personalNotebook.writings[0]?.body, 'Versão íntegra do backup');

  // Case B: No intact prior copy AND primary write fails -> recoveryVerified MUST be false (failed_unverified)!
  const brokenStorage = createMemoryStorage({
    [`${SAVE_SLOT_PREFIX}slot_2`]: '{corrupted}',
    [`${SAVE_SLOT_PREFIX}slot_2${SAVE_BACKUP_SUFFIX}`]: '[]',
  });
  const failSlot2: StorageLike = {
    getItem: (k) => brokenStorage.getItem(k),
    removeItem: (k) => brokenStorage.removeItem?.(k),
    setItem: (k, v) => {
      if (k === `${SAVE_SLOT_PREFIX}slot_2`) throw new Error('DiskFull');
      brokenStorage.setItem(k, v);
    },
  };
  const failedNoRecovery = saveWorldToSlot('slot_2', nextWorld, {
    storage: failSlot2,
    allowOverwriteDifferentCampaign: true,
  });
  assert.equal(failedNoRecovery.ok, false);
  assert.equal(failedNoRecovery.recoveryVerified, false);
  assert.equal(failedNoRecovery.status, 'failed_unverified');

  // Case C: Failure on index write after primary succeeded -> rollback restores intact primary/backup cleanly!
  const rollbackMem = createMemoryStorage();
  const initialSave = saveWorldToSlot('slot_3', base, { label: 'Caderno III', storage: rollbackMem });
  assert.equal(initialSave.ok, true);
  const failIndexStorage: StorageLike = {
    getItem: (k) => rollbackMem.getItem(k),
    removeItem: (k) => rollbackMem.removeItem?.(k),
    setItem: (k, v) => {
      if (k === SAVE_SLOTS_INDEX_KEY) throw new Error('IndexWriteFailed');
      rollbackMem.setItem(k, v);
    },
  };
  const failedIndex = saveWorldToSlot('slot_3', nextWorld, {
    storage: failIndexStorage,
    allowOverwriteDifferentCampaign: true,
  });
  assert.equal(failedIndex.ok, false);
  assert.equal(failedIndex.status, 'failed_preserved');
  assert.equal(failedIndex.recoveryVerified, true);
  const reloadedSlot3 = loadWorldFromSlot('slot_3', rollbackMem);
  assert.equal(reloadedSlot3.ok, true);
  assert.equal(reloadedSlot3.state?.personalNotebook.writings[0]?.body, 'Versão íntegra do backup');
});

// ============================================================================
// PARTE II — ISOLAMENTO DOS SEIS CADERNOS (Itens 5–10)
// ============================================================================

test('V44 Items 7 & 8: Reconstructs real 6-slot inventory from payloads & backups, protects corrupted slots from New Game, and never resurrects deleted slots from stale index backup', () => {
  const storage = createMemoryStorage();
  const w1 = createRichWorld('Campanha no Caderno I', '001');
  const w2 = createRichWorld('Campanha no Caderno II', '004');
  assert.equal(saveWorldToSlot('slot_1', w1, { label: 'Primeiro', storage }).ok, true);
  assert.equal(saveWorldToSlot('slot_2', w2, { label: 'Segundo', storage }).ok, true);
  // Re-save slot_2 to create its backup
  assert.equal(saveWorldToSlot('slot_2', w2, { label: 'Segundo', storage }).ok, true);

  // Corrupt primary of slot_2 (backup remains intact -> recoverable_from_backup)
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_2`, '{broken');
  // Put unrecoverable corrupted raw data in slot_3 (MUST NOT be offered as empty!)
  storage.setItem(`${SAVE_SLOT_PREFIX}slot_3`, '{"unreadable":true}');
  // Wipe the primary index completely & corrupt index backup -> real slots MUST still be discovered!
  storage.removeItem?.(SAVE_SLOTS_INDEX_KEY);
  storage.setItem(SAVE_INDEX_BACKUP_KEY, 'not-json');

  const inspected = inspectAllSaveSlots(storage);
  assert.equal(inspected.storageAvailable, true);
  assert.equal(inspected.entries.find((e) => e.slotId === 'slot_1')?.status, 'intact');
  assert.equal(inspected.entries.find((e) => e.slotId === 'slot_2')?.status, 'recoverable_from_backup');
  assert.equal(inspected.entries.find((e) => e.slotId === 'slot_3')?.status, 'corrupted');
  assert.equal(inspected.entries.find((e) => e.slotId === 'slot_3')?.hasRawData, true);
  assert.equal(inspected.entries.find((e) => e.slotId === 'slot_4')?.status, 'empty');

  // Next available slot MUST skip slot_3 (corrupted with raw data) and pick slot_4!
  assert.equal(getNextAvailableSlotId(inspected.entries), 'slot_4');
  assert.equal(getNextAvailableSlotIdFromStorage(storage), 'slot_4');

  // Even if index writes throw, discovery MUST still list real slots!
  const readOnlyIndexStorage: StorageLike = {
    getItem: (k) => storage.getItem(k),
    removeItem: (k) => storage.removeItem?.(k),
    setItem: (k, v) => {
      if (k === SAVE_SLOTS_INDEX_KEY || k === SAVE_INDEX_BACKUP_KEY) {
        throw new Error('ReadOnlyIndex');
      }
      storage.setItem(k, v);
    },
  };
  const discovered = inspectAllSaveSlots(readOnlyIndexStorage);
  assert.equal(discovered.slots.length, 2);
  assert.equal(discovered.storageAvailable, true);

  // Item 8: Delete slot_1 -> MUST NEVER resurrect from SAVE_INDEX_BACKUP_KEY!
  const delRes = deleteSaveSlot('slot_1', storage);
  assert.equal(delRes.ok, true);
  assert.equal(delRes.outcome, 'deleted');
  // Even if someone deletes primary index right after deleting slot_1, index backup was synced & slot_1 payload is gone
  storage.removeItem?.(SAVE_SLOTS_INDEX_KEY);
  const afterDel = listSaveSlots(storage);
  assert.equal(afterDel.some((s) => s.slotId === 'slot_1'), false);
  assert.equal(afterDel.some((s) => s.slotId === 'slot_2'), true);
});

test('V44 Item 9: Reports partial deletion states accurately from real post-delete storage state', () => {
  const storage = createMemoryStorage();
  const w1 = createRichWorld('Caderno para remoção parcial');
  assert.equal(saveWorldToSlot('slot_1', w1, { label: 'Caderno I', storage }).ok, true);
  assert.equal(saveWorldToSlot('slot_1', w1, { label: 'Caderno I', storage }).ok, true);

  // Case A: Backup removal throws -> recoverable backup remains -> partial_recoverable_remains!
  const failBackupRemove: StorageLike = {
    getItem: (k) => storage.getItem(k),
    setItem: (k, v) => storage.setItem(k, v),
    removeItem: (k) => {
      if (k === `${SAVE_SLOT_PREFIX}slot_1${SAVE_BACKUP_SUFFIX}`) {
        throw new Error('CannotRemoveBackup');
      }
      storage.removeItem?.(k);
    },
  };
  const partialRes = deleteSaveSlot('slot_1', failBackupRemove);
  assert.equal(partialRes.ok, false);
  assert.equal(partialRes.outcome, 'partial_recoverable_remains');
  assert.equal(partialRes.payloadRemoved, false);
  assert.equal(partialRes.recoverableCopyRemains, true);

  // Case B: Payloads removed cleanly, only index write fails -> deleted_index_stale with payloadRemoved: true!
  const storage2 = createMemoryStorage();
  assert.equal(saveWorldToSlot('slot_2', w1, { label: 'Caderno II', storage: storage2 }).ok, true);
  const failIndexOnDelete: StorageLike = {
    getItem: (k) => storage2.getItem(k),
    removeItem: (k) => storage2.removeItem?.(k),
    setItem: (k, v) => {
      if (k === SAVE_SLOTS_INDEX_KEY) throw new Error('IndexBlocked');
      storage2.setItem(k, v);
    },
  };
  const staleRes = deleteSaveSlot('slot_2', failIndexOnDelete);
  assert.equal(staleRes.ok, false);
  assert.equal(staleRes.outcome, 'deleted_index_stale');
  assert.equal(staleRes.payloadRemoved, true);
  // Listing slots still confirms slot_2 is gone because real payload was removed!
  assert.equal(listSaveSlots(storage2).some((s) => s.slotId === 'slot_2'), false);
});

test('V44 Item 10: Strictly enforces the 6 canonical slot IDs (slot_1..slot_6) across all operations', () => {
  const storage = createMemoryStorage();
  const world = createInitialWorldState();

  assert.deepEqual(VALID_SAVE_SLOT_IDS, [
    'slot_1',
    'slot_2',
    'slot_3',
    'slot_4',
    'slot_5',
    'slot_6',
  ]);

  const invalidIds = ['slot_0', 'slot_7', 'foo', 'slot_night', '', '../slot_1', 'SLOT_1'];
  for (const badId of invalidIds) {
    assert.equal(isValidSaveSlotId(badId), false);
    const saveRes = saveWorldToSlot(badId, world, { storage });
    assert.equal(saveRes.ok, false);
    assert.equal(saveRes.code, 'INVALID_SLOT');

    const loadRes = loadWorldFromSlot(badId, storage);
    assert.equal(loadRes.ok, false);

    const delRes = deleteSaveSlot(badId, storage);
    assert.equal(delRes.ok, false);
    assert.equal(delRes.code, 'INVALID_SLOT');

    assert.equal(setActiveSlotId(badId, storage), false);
  }

  // Corrupt ACTIVE_SLOT_KEY -> getActiveSlotId falls back safely to canonical slot_1
  storage.setItem(ACTIVE_SLOT_KEY, 'slot_99');
  assert.equal(getActiveSlotId(storage), 'slot_1');
});

// ============================================================================
// PARTE III — PROTEÇÃO ENTRE ABAS (Itens 11–14)
// ============================================================================

test('V44 Items 11, 12, 13 & 14: Blocks stale-tab overwrite, deleted/replaced slot resurrection, leaves independent slots unaffected, and reports coordination mode transparently', async () => {
  const storage = createMemoryStorage();
  const wA = createRichWorld('Escrito inicial na Aba A', '002');
  const save1 = saveWorldToSlot('slot_1', wA, { label: 'Caderno I', storage });
  assert.equal(save1.ok, true);
  assert.ok(save1.sessionBinding);
  assert.equal(save1.sessionBinding.revision, 1);

  // Two tabs load the same slot_1 at revision 1
  const tabA = loadWorldFromSlot('slot_1', storage);
  const tabB = loadWorldFromSlot('slot_1', storage);
  assert.equal(tabA.ok, true);
  assert.equal(tabB.ok, true);
  assert.equal(tabA.sessionBinding?.campaignId, tabB.sessionBinding?.campaignId);
  assert.equal(tabA.sessionBinding?.revision, 1);

  // Tab B advances & saves -> revision 2 succeeds
  const tabBUpdated = upsertPersonalWritingPage(tabB.state!, {
    id: 'tab_b_note',
    title: 'Anotação da Aba B',
    episodeId: '002',
    body: 'Registro salvo pela Aba B',
  });
  const saveB = saveWorldToSlot('slot_1', tabBUpdated, {
    storage,
    sessionBinding: tabB.sessionBinding,
  });
  assert.equal(saveB.ok, true);
  assert.equal(saveB.sessionBinding?.revision, 2);

  // Tab A tries to autosave with stale revision 1 -> MUST BE REJECTED with exact conflict message!
  const tabAStale = upsertPersonalWritingPage(tabA.state!, {
    id: 'tab_a_note',
    title: 'Anotação da Aba A',
    episodeId: '002',
    body: 'Não pode sobrescrever a Aba B',
  });
  const saveAConflict = saveWorldToSlot('slot_1', tabAStale, {
    storage,
    sessionBinding: tabA.sessionBinding,
  });
  assert.equal(saveAConflict.ok, false);
  assert.equal(saveAConflict.status, 'conflict');
  assert.equal(saveAConflict.conflict, true);
  assert.equal(saveAConflict.code, 'CONFLICT_MODIFIED');
  assert.equal(saveAConflict.error, CROSS_TAB_CONFLICT_MESSAGE);
  assert.equal(
    saveAConflict.error,
    'Este caderno foi modificado em outra sessão. Seus registros não foram sobrescritos.'
  );

  // Confirm Tab B's data in slot_1 is completely intact!
  const verifySlot1 = loadWorldFromSlot('slot_1', storage);
  assert.equal(
    verifySlot1.state?.personalNotebook.writings.some((p) => p.id === 'tab_b_note'),
    true
  );
  assert.equal(
    verifySlot1.state?.personalNotebook.writings.some((p) => p.id === 'tab_a_note'),
    false
  );

  // Independent slot_2 can still be saved freely without interference!
  const wSlot2 = createRichWorld('Caderno II independente', '004');
  const saveSlot2 = saveWorldToSlot('slot_2', wSlot2, { label: 'Caderno II', storage });
  assert.equal(saveSlot2.ok, true);

  // Item 13: Tab B deletes slot_1 -> Tab A (still open on revision 1) MUST NOT resurrect deleted campaign!
  assert.equal(deleteSaveSlot('slot_1', storage).ok, true);
  const resurrectAttempt = saveWorldToSlot('slot_1', tabAStale, {
    storage,
    sessionBinding: tabA.sessionBinding,
  });
  assert.equal(resurrectAttempt.ok, false);
  assert.equal(resurrectAttempt.conflict, true);
  assert.equal(resurrectAttempt.code, 'CONFLICT_DELETED_OR_REPLACED');
  assert.equal(resurrectAttempt.error, CROSS_TAB_CONFLICT_MESSAGE);
  assert.equal(storage.getItem(`${SAVE_SLOT_PREFIX}slot_1`), null);

  // Item 13b: New campaign created in slot_1 -> Tab B (bound to OLD campaignId) MUST NOT overwrite new campaign!
  const brandNew = createRichWorld('Nova campanha no Caderno I', '001');
  const saveBrandNew = saveWorldToSlot('slot_1', brandNew, { label: 'Nova Travessia', storage });
  assert.equal(saveBrandNew.ok, true);
  assert.notEqual(saveBrandNew.sessionBinding?.campaignId, saveB.sessionBinding?.campaignId);

  const staleOldCampaignWrite = saveWorldToSlot('slot_1', tabBUpdated, {
    storage,
    sessionBinding: saveB.sessionBinding,
  });
  assert.equal(staleOldCampaignWrite.ok, false);
  assert.equal(staleOldCampaignWrite.conflict, true);
  assert.equal(staleOldCampaignWrite.code, 'CONFLICT_DELETED_OR_REPLACED');
  // Brand new campaign remains intact!
  const checkBrandNew = loadWorldFromSlot('slot_1', storage);
  assert.equal(checkBrandNew.state?.saveMeta?.campaignId, saveBrandNew.sessionBinding?.campaignId);

  // Item 12: Transparent coordination mode reporting in Node (no Web Locks -> optimistic_revision_guard)
  const mode = getStorageCoordinationMode();
  assert.equal(mode === 'web_locks' || mode === 'optimistic_revision_guard', true);
  const locked = await runWithStorageLock(() => 42);
  assert.equal(locked.result, 42);
  assert.equal(locked.coordinationMode, mode);
});

// ============================================================================
// PARTE IV — CONTINUIDADE E PRESERVAÇÃO DO HISTÓRICO PESSOAL (Itens 15–19)
// ============================================================================

test('V44 Item 15: restartCurrentScenePreservingPersonalHistory restores scene material state while preserving writings, drafts, seals & intentional deletions', () => {
  // Entry snapshot of Cup 001 before scene interactions
  let entryWorld = createInitialWorldState();
  entryWorld = enterCafeIntoEncounter001(entryWorld).world;
  entryWorld.encounter001.goleDeSilencioNote = 'Nota antiga que será apagada';
  entryWorld = upsertPersonalWritingPage(entryWorld, {
    id: 'ultimo_gole_writing_001',
    title: 'Nota inicial',
    episodeId: '001',
    body: 'Nota antiga que será apagada',
  });
  const initialCupX = entryWorld.tableObjects.xicara.x;

  // Player interacts with scene (moves cup) AND creates personal writings, drafts, sealed letter, AND intentionally deletes a page!
  let currentWorld = moveCupInEncounter001(entryWorld, initialCupX + 80, entryWorld.tableObjects.xicara.y).world;
  assert.notEqual(currentWorld.tableObjects.xicara.x, initialCupX);
  currentWorld = deletePersonalWritingPage(currentWorld, 'ultimo_gole_writing_001');
  currentWorld = upsertPersonalWritingPage(currentWorld, {
    id: 'new_during_scene',
    title: 'Reflexão durante a manhã',
    episodeId: '001',
    body: 'Escrito criado durante a cena que jamais deve se perder ao reiniciar a cena.',
  });
  currentWorld = setUltimoGoleDraft(currentWorld, '001', {
    prompt001A: 'Rascunho em andamento',
  } as never);
  currentWorld = saveSealedLetter007(currentWorld, {
    paper: {
      frontText: 'Carta selada pessoal',
      backText: '',
      strokes: [],
      folded: true,
      inEnvelope: true,
      sealed: true,
      torn: false,
      side: 'front',
    },
    title: 'Carta selada',
  } as never);
  currentWorld = {
    ...currentWorld,
    saveMeta: { campaignId: 'camp_preserve_1', revision: 7, slotId: 'slot_1' },
  };

  const restarted = restartCurrentScenePreservingPersonalHistory(entryWorld, currentWorld);

  // Material scene state restored to entry snapshot!
  assert.equal(restarted.tableObjects.xicara.x, initialCupX);
  // New writing preserved!
  assert.equal(
    restarted.personalNotebook.writings.some((p) => p.id === 'new_during_scene'),
    true
  );
  // Draft & sealed letter preserved!
  assert.ok(restarted.personalNotebook.draftsByEpisode?.['001']);
  assert.ok(restarted.personalNotebook.sealedLetter007);
  // Intentional deletion did NOT resurrect!
  assert.equal(
    restarted.personalNotebook.writings.some((p) => p.id === 'ultimo_gole_writing_001'),
    false
  );
  assert.equal(restarted.encounter001.goleDeSilencioNote, '');
  assert.equal(
    restarted.personalNotebook.deletedWritingIds?.includes('ultimo_gole_writing_001'),
    true
  );
  // Campaign saveMeta preserved!
  assert.equal(restarted.saveMeta?.campaignId, 'camp_preserve_1');
  assert.equal(restarted.saveMeta?.revision, 7);
});

test('V44 Item 17: resolveContinueLatestDecision distinguishes loaded_latest, recovered_from_backup, other_slots_available, in_memory_only, and none_recoverable', () => {
  // 1. loaded_latest
  const s1 = createMemoryStorage();
  const w1 = createRichWorld('Última partida íntegra', '003');
  assert.equal(saveWorldToSlot('slot_1', w1, { label: 'Caderno I', storage: s1 }).ok, true);
  const d1 = resolveContinueLatestDecision({ storage: s1, preferredSlotId: 'slot_1' });
  assert.equal(d1.kind, 'loaded_latest');
  assert.equal(d1.slotId, 'slot_1');
  assert.equal(d1.state?.dramaturgia.activeEpisodeId, '003');

  // 2. recovered_from_backup
  assert.equal(saveWorldToSlot('slot_1', w1, { label: 'Caderno I', storage: s1 }).ok, true);
  s1.setItem(`${SAVE_SLOT_PREFIX}slot_1`, '{broken');
  const d2 = resolveContinueLatestDecision({ storage: s1, preferredSlotId: 'slot_1' });
  assert.equal(d2.kind, 'recovered_from_backup');
  assert.equal(d2.slotId, 'slot_1');
  assert.ok(d2.notice);

  // 3. other_slots_available (active slot_1 is unrecoverably corrupted, but slot_2 is intact)
  const w2 = createRichWorld('Outro caderno íntegro', '005');
  assert.equal(saveWorldToSlot('slot_2', w2, { label: 'Caderno II', storage: s1 }).ok, true);
  s1.setItem(`${SAVE_SLOT_PREFIX}slot_1`, '{broken');
  s1.setItem(`${SAVE_SLOT_PREFIX}slot_1${SAVE_BACKUP_SUFFIX}`, '[]');
  s1.setItem(ACTIVE_SLOT_KEY, 'slot_1');
  const d3 = resolveContinueLatestDecision({ storage: s1, preferredSlotId: 'slot_1' });
  assert.equal(d3.kind, 'other_slots_available');
  assert.equal(d3.availableSlots.length, 1);
  assert.equal(d3.availableSlots[0]?.slotId, 'slot_2');
  // Corrupted raw data in slot_1 MUST remain preserved!
  assert.equal(s1.getItem(`${SAVE_SLOT_PREFIX}slot_1`), '{broken');

  // 4. in_memory_only (no stored slot recoverable, explicit unsaved in-memory session present)
  const emptyStorage = createMemoryStorage();
  const d4 = resolveContinueLatestDecision({
    storage: emptyStorage,
    inMemoryWorld: w1,
    hasInMemorySession: true,
  });
  assert.equal(d4.kind, 'in_memory_only');
  assert.equal(d4.state, w1);

  // 5. none_recoverable (empty or only corrupted slots, no in-memory session)
  const corruptedOnly = createMemoryStorage({
    [`${SAVE_SLOT_PREFIX}slot_1`]: '{}',
    [ACTIVE_SLOT_KEY]: 'slot_1',
  });
  const d5 = resolveContinueLatestDecision({
    storage: corruptedOnly,
    preferredSlotId: 'slot_1',
    hasInMemorySession: false,
  });
  assert.equal(d5.kind, 'none_recoverable');
  assert.equal(d5.state, undefined);
  assert.equal(corruptedOnly.getItem(`${SAVE_SLOT_PREFIX}slot_1`), '{}');
});

test('V44 Item 18: Unavailable/throwing localStorage never throws uncaught exceptions across all storage APIs', () => {
  const throwingStorage: StorageLike = {
    getItem() {
      throw new Error('SecurityError: Storage disabled');
    },
    setItem() {
      throw new Error('SecurityError: Storage disabled');
    },
    removeItem() {
      throw new Error('SecurityError: Storage disabled');
    },
  };

  assert.equal(isStorageAvailable(throwingStorage), false);

  const inspected = inspectAllSaveSlots(throwingStorage);
  assert.equal(inspected.storageAvailable, false);
  assert.equal(inspected.slots.length, 0);
  assert.equal(inspected.entries.every((e) => e.status === 'storage_unavailable'), true);

  assert.deepEqual(listSaveSlots(throwingStorage), []);
  assert.equal(getActiveSlotId(throwingStorage), 'slot_1');
  assert.equal(setActiveSlotId('slot_2', throwingStorage), false);

  const loaded = loadWorldFromSlot('slot_1', throwingStorage);
  assert.equal(loaded.ok, false);
  assert.equal(loaded.code, 'STORAGE_UNAVAILABLE');

  const saved = saveWorldToSlot('slot_1', createInitialWorldState(), { storage: throwingStorage });
  assert.equal(saved.ok, false);
  assert.equal(saved.status, 'storage_unavailable');
  assert.equal(saved.code, 'STORAGE_UNAVAILABLE');

  const deleted = deleteSaveSlot('slot_1', throwingStorage);
  assert.equal(deleted.ok, false);
  assert.equal(deleted.code, 'STORAGE_UNAVAILABLE');

  const legacyLoad = loadWorldState(throwingStorage);
  assert.equal(legacyLoad.hasSavedSession, false);
  assert.equal(legacyLoad.storageAvailable, false);

  const decision = resolveContinueLatestDecision({ storage: throwingStorage });
  assert.equal(decision.kind, 'none_recoverable');
  assert.equal(decision.storageAvailable, false);
});

test('V44 Legacy migration safety: Only migrates v3/v4 legacy key into slot_1 when all 6 slots are truly empty and payload passes validation', () => {
  const legacyWorld = createRichWorld('Partida legada da versão anterior', '004');
  const legacyStorage = createMemoryStorage({
    [LEGACY_STORAGE_KEY_V3]: JSON.stringify(legacyWorld),
  });

  const inspected = inspectAllSaveSlots(legacyStorage);
  assert.equal(inspected.slots.length, 1);
  assert.equal(inspected.slots[0]?.slotId, 'slot_1');
  assert.equal(inspected.slots[0]?.episodeId, '004');

  // If legacy key has corrupted "{}" -> NEVER migrates or creates fake Cup 001 slot!
  const corruptLegacy = createMemoryStorage({
    [STORAGE_KEY]: '{}',
  });
  const inspectedCorrupt = inspectAllSaveSlots(corruptLegacy);
  assert.equal(inspectedCorrupt.slots.length, 0);
});
