import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cafeAudio } from './audio';
import {
  applySettingsToWorld,
  computeEffectiveAudioLevels,
  DEFAULT_GLOBAL_SETTINGS,
  GlobalUserSettings,
  isDesktopShellAvailable,
  loadGlobalSettings,
  requestApplicationExit,
  resolveEscapeAction,
  sanitizeGlobalSettings,
  saveGlobalSettings,
  SETTINGS_STORAGE_KEY,
} from './settings';
import {
  createInitialWorldState,
  deleteSaveSlot,
  getLatestSaveSlot,
  getNextAvailableSlotId,
  listSaveSlots,
  loadWorldFromSlot,
  saveWorldToSlot,
  STORAGE_KEY,
} from './storage';

function createMemoryStorage(options?: { failOnWrite?: boolean }): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.failOnWrite) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(key, value);
    },
  };
}

describe('Section 10 — Independent Settings Persistence & Audio Mixer', () => {
  it('persists audio and presentation settings independently and sanitizes out-of-range values', () => {
    const storage = createMemoryStorage();
    const custom: GlobalUserSettings = {
      ...DEFAULT_GLOBAL_SETTINGS,
      masterVolume: 0.72,
      ambienceVolume: 0.45,
      musicVolume: 0.35,
      sfxVolume: 0.8,
      voiceVolume: 0.9,
      textSfxVolume: 0.4,
      ambienceEnabled: false,
      musicEnabled: true,
      sfxEnabled: true,
      voiceEnabled: false,
      textSfxEnabled: true,
      muted: false,
      textSize: 'large',
      textSpeed: 'fast',
      textAnimationEnabled: false,
      subtitlesEnabled: false,
      reducedMotion: true,
    };

    const res = saveGlobalSettings(custom, storage);
    assert.equal(res.ok, true);
    assert.ok(storage.getItem(SETTINGS_STORAGE_KEY));

    const reloaded = loadGlobalSettings(storage);
    assert.equal(reloaded.masterVolume, 0.72);
    assert.equal(reloaded.ambienceEnabled, false);
    assert.equal(reloaded.voiceEnabled, false);
    assert.equal(reloaded.textSize, 'large');
    assert.equal(reloaded.textSpeed, 'fast');
    assert.equal(reloaded.textAnimationEnabled, false);
    assert.equal(reloaded.subtitlesEnabled, false);
    assert.equal(reloaded.reducedMotion, true);

    const sanitized = sanitizeGlobalSettings({
      masterVolume: 4.5,
      musicVolume: -2,
      textSize: 'invalid' as unknown as 'normal',
      textSpeed: 'warp' as unknown as 'normal',
    });
    assert.equal(sanitized.masterVolume, 1);
    assert.equal(sanitized.musicVolume, 0);
    assert.equal(sanitized.textSize, 'normal');
    assert.equal(sanitized.textSpeed, 'instant');
  });

  it('reports explicit error when settings storage fails without throwing', () => {
    const failing = createMemoryStorage({ failOnWrite: true });
    const res = saveGlobalSettings(DEFAULT_GLOBAL_SETTINGS, failing);
    assert.equal(res.ok, false);
    assert.ok(res.error && res.error.length > 0);
  });

  it('preserves user settings when switching between different save slots via applySettingsToWorld', () => {
    const storage = createMemoryStorage();
    const slot1World = createInitialWorldState();
    slot1World.dramaturgia.activeEpisodeId = '003';
    slot1World.textSpeed = 'slow';

    const slot2World = createInitialWorldState();
    slot2World.dramaturgia.activeEpisodeId = '001';
    slot2World.textSpeed = 'normal';

    saveWorldToSlot('slot_1', slot1World, { label: 'Primeira travessia', storage });
    saveWorldToSlot('slot_2', slot2World, { label: 'Segunda travessia', storage });

    const userPrefs: GlobalUserSettings = {
      ...DEFAULT_GLOBAL_SETTINGS,
      masterVolume: 0.65,
      textSize: 'large',
      textSpeed: 'instant',
      textSfxEnabled: false,
      reducedMotion: true,
    };

    const loaded1 = loadWorldFromSlot('slot_1', storage);
    const loaded2 = loadWorldFromSlot('slot_2', storage);
    assert.equal(loaded1.ok, true);
    assert.equal(loaded2.ok, true);

    const applied1 = applySettingsToWorld(loaded1.state!, userPrefs);
    const applied2 = applySettingsToWorld(loaded2.state!, userPrefs);

    assert.equal(applied1.dramaturgia.activeEpisodeId, '003');
    assert.equal(applied2.dramaturgia.activeEpisodeId, '001');
    assert.equal(applied1.textSpeed, 'instant');
    assert.equal(applied2.textSpeed, 'instant');
    assert.equal(applied1.largeText, true);
    assert.equal(applied2.largeText, true);
    assert.equal(applied1.textSfxMuted, true);
    assert.equal(applied2.reducedMotion, true);
  });

  it('computes independent 6-channel audio gains and respects per-channel toggles, global mute and pause', () => {
    const custom: GlobalUserSettings = {
      ...DEFAULT_GLOBAL_SETTINGS,
      masterVolume: 0.5,
      ambienceVolume: 0.8,
      musicVolume: 0.6,
      sfxVolume: 0.9,
      voiceVolume: 0.7,
      textSfxVolume: 0.4,
      ambienceEnabled: true,
      musicEnabled: false,
      sfxEnabled: true,
      voiceEnabled: true,
      textSfxEnabled: false,
      muted: false,
    };

    const live = computeEffectiveAudioLevels(custom, false);
    assert.ok(live.master > 0.4 && live.master < 0.5);
    assert.equal(live.ambience, 0.8);
    assert.equal(live.music, 0);
    assert.equal(live.sfx, 0.9);
    assert.equal(live.voice, 0.7);
    assert.equal(live.textSfx, 0);

    const pausedLevels = computeEffectiveAudioLevels(custom, true);
    assert.equal(pausedLevels.master, 0);

    const mutedLevels = computeEffectiveAudioLevels({ ...custom, muted: true }, false);
    assert.equal(mutedLevels.master, 0);

    // Verify audio engine applies settings cleanly in headless environment
    cafeAudio.applyAudioSettings(custom);
    assert.equal(cafeAudio.getMasterVolume(), 0.5);
    const enabledMap = cafeAudio.getChannelEnabled();
    assert.equal(enabledMap.music, false);
    assert.equal(enabledMap.textSfx, false);
    assert.equal(enabledMap.ambience, true);
    assert.equal(cafeAudio.getTextSfxMuted(), true);
    // Restore default audio engine state
    cafeAudio.applyAudioSettings(DEFAULT_GLOBAL_SETTINGS);
  });
});

describe('Section 10 — Multi-Slot Saves, Legacy Migration & Non-Destructive New Game', () => {
  it('migrates legacy single-slot saves automatically into slot_1 without data loss', () => {
    const storage = createMemoryStorage();
    const legacyWorld = createInitialWorldState();
    legacyWorld.dramaturgia.activeEpisodeId = '004';
    legacyWorld.dramaturgia.completedEpisodes = ['001', '002', '003'];
    legacyWorld.playerNotes = 'Chuva na porta sem placa.';
    storage.setItem(STORAGE_KEY, JSON.stringify(legacyWorld));

    const slots = listSaveSlots(storage);
    assert.equal(slots.length, 1);
    assert.equal(slots[0].slotId, 'slot_1');
    assert.equal(slots[0].episodeId, '004');
    assert.equal(slots[0].completedCount, 3);

    const loaded = loadWorldFromSlot('slot_1', storage);
    assert.equal(loaded.ok, true);
    assert.equal(loaded.state?.playerNotes, 'Chuva na porta sem placa.');
  });

  it('allocates a distinct slot for New Game so prior progress is never silently erased', () => {
    const storage = createMemoryStorage();
    const campaignA = createInitialWorldState();
    campaignA.dramaturgia.activeEpisodeId = '007';
    campaignA.dramaturgia.completedEpisodes = ['001', '002', '003', '004', '005', '006'];

    const resA = saveWorldToSlot('slot_1', campaignA, { label: 'Caderno Antigo', storage });
    assert.equal(resA.ok, true);

    const existing = listSaveSlots(storage);
    const nextSlotId = getNextAvailableSlotId(existing);
    assert.ok(nextSlotId);
    assert.notEqual(nextSlotId, 'slot_1');
    assert.equal(nextSlotId, 'slot_2');

    const campaignB = createInitialWorldState();
    campaignB.dramaturgia.activeEpisodeId = '001';
    const resB = saveWorldToSlot(nextSlotId, campaignB, { label: 'Nova Travessia', storage });
    assert.equal(resB.ok, true);

    const allSlots = listSaveSlots(storage);
    assert.equal(allSlots.length, 2);

    const checkA = loadWorldFromSlot('slot_1', storage);
    assert.equal(checkA.ok, true);
    assert.equal(checkA.state?.dramaturgia.activeEpisodeId, '007');
    assert.equal(checkA.state?.dramaturgia.completedEpisodes.length, 6);

    const latest = getLatestSaveSlot(storage);
    assert.ok(latest);

    const del = deleteSaveSlot('slot_2', storage);
    assert.equal(del.ok, true);
    assert.equal(listSaveSlots(storage).length, 1);
    assert.equal(listSaveSlots(storage)[0].slotId, 'slot_1');
  });

  it('returns explicit error result when saving fails due to storage quota', () => {
    const failing = createMemoryStorage({ failOnWrite: true });
    const world = createInitialWorldState();
    const res = saveWorldToSlot('slot_1', world, { label: 'Teste', storage: failing });
    assert.equal(res.ok, false);
    assert.ok(res.error && res.error.includes('Falha ao salvar'));
  });
});

describe('Section 10 — Escape Hierarchy & Desktop Exit Bridge', () => {
  const baseInput = {
    isTitleScreen: false,
    exitFarewellOpen: false,
    exitConfirmOpen: false,
    optionsOpen: false,
    saveLoadOpen: false,
    creditsOpen: false,
    newGameConfirmOpen: false,
    portalMapOpen: false,
    ultimoGoleOpen: false,
    journalOpen: false,
    pauseOpen: false,
  };

  it('enforces exact Escape priority: inner modals -> writing/composition draft protection -> Pause toggle', () => {
    // On clean gameplay, Esc opens Pause
    assert.equal(resolveEscapeAction(baseInput), 'open_pause');

    // On Pause with no inner modal, Esc resumes
    assert.equal(resolveEscapeAction({ ...baseInput, pauseOpen: true }), 'resume_from_pause');

    // On Pause + Options open, Esc closes Options first (keeps Pause open)
    assert.equal(
      resolveEscapeAction({ ...baseInput, pauseOpen: true, optionsOpen: true }),
      'close_options'
    );

    // On Pause + Leave Confirmation open, Esc cancels confirmation first
    assert.equal(
      resolveEscapeAction({ ...baseInput, pauseOpen: true, exitConfirmOpen: true }),
      'close_exit_confirm'
    );

    // On UltimoGole writing/composition modal, Esc closes while preserving drafts (never jumps straight to Pause)
    assert.equal(
      resolveEscapeAction({ ...baseInput, ultimoGoleOpen: true }),
      'close_ultimo_gole_preserve_draft'
    );

    // On Caderno modal, Esc closes while preserving notes
    assert.equal(
      resolveEscapeAction({ ...baseInput, journalOpen: true }),
      'close_journal_preserve_draft'
    );

    // On Title screen with no open modal, Esc is a no-op
    assert.equal(resolveEscapeAction({ ...baseInput, isTitleScreen: true }), 'none');

    // On Title screen with New Game confirm open, Esc cancels confirm
    assert.equal(
      resolveEscapeAction({ ...baseInput, isTitleScreen: true, newGameConfirmOpen: true }),
      'close_new_game_confirm'
    );

    // On Title screen with Credits open, Esc closes Credits
    assert.equal(
      resolveEscapeAction({ ...baseInput, isTitleScreen: true, creditsOpen: true }),
      'close_credits'
    );
  });

  it('detects desktop bridges and falls back gracefully in browser environments', () => {
    assert.equal(isDesktopShellAvailable({}), false);
    const webRes = requestApplicationExit({});
    assert.equal(webRes.exitedHost, false);
    assert.equal(webRes.fallbackAction, 'return_to_farewell');

    let electronQuitCalled = false;
    const electronWin = {
      electronAPI: {
        quit: () => {
          electronQuitCalled = true;
        },
      },
    };
    assert.equal(isDesktopShellAvailable(electronWin), true);
    const desktopRes = requestApplicationExit(electronWin);
    assert.equal(desktopRes.exitedHost, true);
    assert.equal(electronQuitCalled, true);

    let tauriExitCode: number | undefined;
    const tauriWin = {
      __TAURI__: {
        process: {
          exit: (code?: number) => {
            tauriExitCode = code;
          },
        },
      },
    };
    assert.equal(isDesktopShellAvailable(tauriWin), true);
    const tauriRes = requestApplicationExit(tauriWin);
    assert.equal(tauriRes.exitedHost, true);
    assert.equal(tauriExitCode, 0);
  });
});
