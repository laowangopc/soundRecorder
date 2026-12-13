import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeNativePermissions,
  normalizeNativeAudioUrl,
  normalizeWaveLevels,
} from './androidRecorderBridge';

test('normalizeNativeAudioUrl converts valid native file paths and rejects blanks', () => {
  const converted = normalizeNativeAudioUrl(
    '/data/user/0/com.shengji.voicerecorder/files/recordings/shengji_pocket_1.wav',
    (p) => `https://localhost/_capacitor_file_${p}`
  );
  assert.equal(
    converted,
    'https://localhost/_capacitor_file_/data/user/0/com.shengji.voicerecorder/files/recordings/shengji_pocket_1.wav'
  );
  assert.equal(normalizeNativeAudioUrl('   '), undefined);
  assert.equal(normalizeNativeAudioUrl(null), undefined);
});

test('normalizeWaveLevels clamps and resamples native amplitudes cleanly to 24 bars', () => {
  const levels = normalizeWaveLevels([0.05, 0.5, 1.4, Number.NaN], 24);
  assert.equal(levels.length, 24);
  assert.ok(levels.every((v) => v >= 0.14 && v <= 1));
  assert.equal(levels[0], 0.14);

  const fallback = normalizeWaveLevels([], 24);
  assert.equal(fallback.length, 24);
  assert.equal(fallback[0], 0.16);
});

test('mergeNativePermissions applies valid Android OS permission states safely', () => {
  const merged = mergeNativePermissions(
    { mic: 'pending', notification: 'pending', battery: 'pending' },
    { mic: 'granted', battery: 'granted' }
  );
  assert.deepEqual(merged, {
    mic: 'granted',
    notification: 'pending',
    battery: 'granted',
  });
});
