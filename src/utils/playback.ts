export const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;

export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

export function formatPlaybackRate(rate: PlaybackRate): string {
  return rate === 1 || rate === 2 ? `${rate.toFixed(1)}x` : `${rate}x`;
}

export function calculateRemainingReviewSec(
  durationSec: number,
  currentSec: number,
  rate: PlaybackRate
): number {
  const safeDuration = Math.max(0, durationSec);
  const safeCurrent = Math.min(safeDuration, Math.max(0, currentSec));
  const remainingAudioSec = Math.max(0, safeDuration - safeCurrent);
  return Math.ceil(remainingAudioSec / rate);
}

export function advanceSimulatedTime(
  currentSec: number,
  deltaRealSec: number,
  rate: PlaybackRate,
  durationSec: number
): { nextSec: number; finished: boolean } {
  const safeDuration = Math.max(0, durationSec);
  if (safeDuration === 0) {
    return { nextSec: 0, finished: true };
  }
  const rawNext = currentSec + Math.max(0, deltaRealSec) * rate;
  if (rawNext >= safeDuration) {
    return { nextSec: safeDuration, finished: true };
  }
  return { nextSec: rawNext, finished: false };
}
