import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYBACK_RATES,
  advanceSimulatedTime,
  calculateRemainingReviewSec,
  formatPlaybackRate,
} from './playback';

test('PLAYBACK_RATES and formatPlaybackRate expose exact requested speed labels', () => {
  assert.deepEqual(
    PLAYBACK_RATES.map((r) => formatPlaybackRate(r)),
    ['1.0x', '1.25x', '1.5x', '2.0x']
  );
});

test('calculateRemainingReviewSec scales remaining time inversely with speed', () => {
  assert.equal(calculateRemainingReviewSec(120, 0, 1), 120);
  assert.equal(calculateRemainingReviewSec(120, 0, 1.5), 80);
  assert.equal(calculateRemainingReviewSec(120, 0, 2), 60);
  assert.equal(calculateRemainingReviewSec(120, 60, 1.25), 48);
  assert.equal(calculateRemainingReviewSec(120, 150, 2), 0);
});

test('advanceSimulatedTime advances proportionally to playback rate and clamps at duration', () => {
  const step1 = advanceSimulatedTime(10, 1, 1.5, 100);
  assert.equal(step1.nextSec, 11.5);
  assert.equal(step1.finished, false);

  const step2 = advanceSimulatedTime(99, 1, 2, 100);
  assert.equal(step2.nextSec, 100);
  assert.equal(step2.finished, true);
});
