import assert from 'node:assert/strict';
import test from 'node:test';
import { ASSETS } from './assets';
import { AUDIO_ASSET_SLOTS, cafeAudio, PROVISIONAL_AUDIO_ASSETS } from './audio';
import { PROLOGUE_MOVEMENTS } from './prologue';
import { createInitialWorldState, hydrateWorldState } from './storage';
import {
  computeOrganicBlipParameters,
  getCharacterRevealDelayMs,
  getTextRevealCadence,
  getWorldTextSettings,
  isAudibleTextCharacter,
  resolveLineVoiceProfile,
  resolveTextVoiceProfile,
  shouldEmitTextSoundBlip,
  TEXT_VOICE_PROFILES,
} from './textSound';

test('Organic text sound profiles distinguish Bode, protagonist, narrator, and manifestation timbres', () => {
  assert.equal(resolveTextVoiceProfile('O Bode', 'bode_speech'), 'bode');
  assert.equal(resolveTextVoiceProfile('Você', 'protagonist_speech'), 'protagonist');
  assert.equal(resolveTextVoiceProfile(null, 'narration'), 'narrator');
  assert.equal(resolveTextVoiceProfile('Voz atrás da porta', 'manifestation'), 'manifestation');

  // Bode's timbre is deeper than protagonist and narrator
  assert.ok(TEXT_VOICE_PROFILES.bode.baseHz < TEXT_VOICE_PROFILES.protagonist.baseHz);
  assert.ok(TEXT_VOICE_PROFILES.protagonist.baseHz < TEXT_VOICE_PROFILES.narrator.baseHz);

  // Organic micro-variation produces slightly different frequencies across characters
  const pA = computeOrganicBlipParameters('bode', 'a', 0, 0.6);
  const pB = computeOrganicBlipParameters('bode', 't', 1, 0.6);
  assert.notEqual(pA.frequencyHz, pB.frequencyHz);
  assert.ok(pA.gain > 0);
});

test('Organic text sound gate skips whitespace/punctuation, rate-limits blips, and emits ZERO sound on instant reveal or mute/pause', () => {
  assert.equal(isAudibleTextCharacter(' '), false);
  assert.equal(isAudibleTextCharacter('\n'), false);
  assert.equal(isAudibleTextCharacter('.'), false);
  assert.equal(isAudibleTextCharacter('—'), false);
  assert.equal(isAudibleTextCharacter('…'), false);
  assert.equal(isAudibleTextCharacter('é'), true);
  assert.equal(isAudibleTextCharacter('B'), true);

  const baseParams = {
    char: 'a',
    profile: 'bode' as const,
    nowMs: 1000,
    lastPlayedMs: 800,
    paused: false,
    globalMuted: false,
    textSfxMuted: false,
    textSfxVolume: 0.52,
    immediateReveal: false,
  };
  assert.equal(shouldEmitTextSoundBlip(baseParams), true);

  // Rate-limiting prevents robotic buzzing
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, nowMs: 820 }), false);
  // Instant reveal (click/Space) MUST emit zero sound bursts
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, immediateReveal: true }), false);
  // Paused, global mute, independent textSfx mute, or zero textSfxVolume silence blips cleanly
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, paused: true }), false);
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, globalMuted: true }), false);
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, textSfxMuted: true }), false);
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, textSfxVolume: 0 }), false);
  // Punctuation/whitespace never trigger blips
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, char: ' ' }), false);
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, char: ',' }), false);
  // Acoustic coexistence: yields cleanly while spoken narration or Cup 010 vocal manifestations are active
  assert.equal(shouldEmitTextSoundBlip({ ...baseParams, voiceDuckingActive: true }), false);

  // Line-level distinction within a single multi-line beat & expressive literary punctuation pauses
  assert.equal(resolveLineVoiceProfile('— Senta.', 'narrator', 'O Bode'), 'bode');
  assert.equal(resolveLineVoiceProfile('— Eu tentei avisar.', 'narrator', 'Você'), 'protagonist');
  assert.equal(resolveLineVoiceProfile('O Bode pousa a colher sobre o carvalho.', 'bode', 'O Bode'), 'narrator');
  assert.equal(resolveLineVoiceProfile('“Eu avisei.”', 'narrator', null), 'manifestation');
  assert.ok(getCharacterRevealDelayMs('…', 25) > getCharacterRevealDelayMs(',', 25));
  assert.ok(getCharacterRevealDelayMs('.', 25) > getCharacterRevealDelayMs('a', 25));
});

test('Text reveal cadence respects slow/normal/fast/instant speeds, animation toggle, and reduced motion', () => {
  const slow = getTextRevealCadence('slow', true, false);
  const normal = getTextRevealCadence('normal', true, false);
  const fast = getTextRevealCadence('fast', true, false);
  const instant = getTextRevealCadence('instant', true, false);
  const noAnim = getTextRevealCadence('normal', false, false);
  const reduced = getTextRevealCadence('normal', true, true);

  assert.equal(slow.immediate, false);
  assert.equal(normal.immediate, false);
  assert.equal(fast.immediate, false);
  assert.ok(slow.intervalMs > normal.intervalMs);
  assert.ok(normal.intervalMs > fast.intervalMs);
  assert.equal(instant.immediate, true);
  assert.equal(noAnim.immediate, true);
  assert.equal(reduced.immediate, true);
});

test('5-channel audio & text settings persist across serialization and cafeAudio pause/mixer setters remain safe headlessly', () => {
  const initial = createInitialWorldState();
  const modified = {
    ...initial,
    voiceVolume: 0.64,
    textSfxVolume: 0.38,
    textSfxMuted: true,
    textSpeed: 'fast' as const,
    textAnimationEnabled: false,
  };
  const hydrated = hydrateWorldState(JSON.parse(JSON.stringify(modified)));
  assert.equal(hydrated.voiceVolume, 0.64);
  assert.equal(hydrated.textSfxVolume, 0.38);
  assert.equal(hydrated.textSfxMuted, true);
  assert.equal(hydrated.textSpeed, 'fast');
  assert.equal(hydrated.textAnimationEnabled, false);

  const settings = getWorldTextSettings(hydrated);
  assert.equal(settings.speed, 'fast');
  assert.equal(settings.animationEnabled, false);
  assert.equal(settings.textSfxMuted, true);
  assert.equal(settings.textSfxVolume, 0.38);

  // Headless Node safety for cafeAudio setters & voice ducking coexistence
  cafeAudio.setVolumes({ ambience: 0.5, music: 0.3, sfx: 0.6, voice: 0.7, textSfx: 0.4 });
  cafeAudio.setTextSfxMuted(true);
  cafeAudio.setVoiceDucking(true);
  assert.equal(cafeAudio.isVoiceDuckingActive(), true);
  cafeAudio.setVoiceDucking(false);
  assert.equal(cafeAudio.isVoiceDuckingActive(), false);
  cafeAudio.setPaused(true);
  cafeAudio.setMusicalMood('permanencia');
  cafeAudio.setRuptureMusicLayer(0);
  cafeAudio.setPaused(false);
  assert.ok(PROVISIONAL_AUDIO_ASSETS.some((entry) => entry.key === 'nigredo_main_theme'));
  assert.ok(PROVISIONAL_AUDIO_ASSETS.some((entry) => entry.key === 'voice_010_nao'));
  assert.ok('nao' in AUDIO_ASSET_SLOTS);
  assert.ok('chega' in AUDIO_ASSET_SLOTS);
  assert.ok('eu_avisei' in AUDIO_ASSET_SLOTS);
});

test('Prologue Movements I–V use harmonized gothic paintings (including black-furred desert goat) and dark gothic Nigredo Bode sprites', () => {
  assert.equal(PROLOGUE_MOVEMENTS.length, 6);
  const mov1 = PROLOGUE_MOVEMENTS[0];
  const mov2 = PROLOGUE_MOVEMENTS[1];
  const mov3 = PROLOGUE_MOVEMENTS[2];
  const mov4 = PROLOGUE_MOVEMENTS[3];
  const mov5 = PROLOGUE_MOVEMENTS[4];

  assert.equal(mov1.plateAssetSrc, ASSETS.prologoDoisBodes);
  assert.equal(mov2.plateAssetSrc, ASSETS.prologoMaosFaltas);
  assert.equal(mov3.plateAssetSrc, ASSETS.prologoDeserto);
  assert.equal(mov4.plateAssetSrc, ASSETS.prologoRetorno);
  assert.equal(mov5.plateAssetSrc, ASSETS.prologoMesaCadeiraAdulta);
  assert.match(ASSETS.prologoDeserto, /prologue_exile_desert_/);
  assert.match(ASSETS.bodeRepouso, /bode_nigredo_repouso\.webp$/);
  assert.match(ASSETS.bodeServindo, /bode_nigredo_servindo\.webp$/);
  assert.match(ASSETS.bodeBebendo, /bode_nigredo_beber\.webp$/);

  for (const mov of PROLOGUE_MOVEMENTS) {
    assert.ok(mov.plateAssetSrc, `Prologue movement ${mov.id} must define plateAssetSrc`);
    assert.ok(
      !mov.plateAssetSrc.includes('cadeira_pequena'),
      `Prologue movement ${mov.id} must NEVER use cadeira_pequena.webp`
    );
  }
});

test('§5 Explicit per-line speaker identity overrides punctuation heuristics and §8 Cup 010 vocal preload is safe headlessly', async () => {
  assert.equal(
    resolveLineVoiceProfile('“Talvez eu tenha ficado.”', 'bode', 'O Bode', 'protagonist'),
    'protagonist'
  );
  assert.equal(
    resolveLineVoiceProfile('O silêncio pesa.', 'protagonist', null, 'bode'),
    'bode'
  );
  assert.equal(
    resolveLineVoiceProfile('— Fica.', 'bode', 'O Bode', 'manifestation'),
    'manifestation'
  );

  await cafeAudio.preloadDoorVoices010();
  const preloadState = cafeAudio.getDoorVoicePreloadState010();
  assert.ok('nao' in preloadState);
  assert.ok('chega' in preloadState);
  assert.ok('eu_avisei' in preloadState);
});
