package com.shengji.voicerecorder.dsp;

/**
 * Real-time audio DSP for pocket and everyday voice recording:
 * - 2nd-order Butterworth high-pass biquad filter at 180 Hz to suppress cloth friction & low-frequency rumble.
 * - Gentle vocal gain (+2.6 dB / 1.35x) with soft saturation protection for muffled pocket pickup.
 * - Frame RMS energy VAD with adaptive noise floor tracking and 14-bar visualizer level extraction.
 */
public final class PocketAudioProcessor {
    private final double b0;
    private final double b1;
    private final double b2;
    private final double a1;
    private final double a2;

    private double x1 = 0.0;
    private double x2 = 0.0;
    private double y1 = 0.0;
    private double y2 = 0.0;

    private double noiseFloorRms = 240.0;
    private static final double MIN_SPEECH_RMS = 420.0;
    private static final double POCKET_VOCAL_GAIN = 1.35;

    public PocketAudioProcessor(int sampleRateHz, double cutoffHz) {
        double omega = 2.0 * Math.PI * cutoffHz / sampleRateHz;
        double cosOmega = Math.cos(omega);
        double sinOmega = Math.sin(omega);
        double q = 0.7071067811865476; // Butterworth Q
        double alpha = sinOmega / (2.0 * q);

        double rawB0 = (1.0 + cosOmega) / 2.0;
        double rawB1 = -(1.0 + cosOmega);
        double rawB2 = (1.0 + cosOmega) / 2.0;
        double rawA0 = 1.0 + alpha;
        double rawA1 = -2.0 * cosOmega;
        double rawA2 = 1.0 - alpha;

        this.b0 = rawB0 / rawA0;
        this.b1 = rawB1 / rawA0;
        this.b2 = rawB2 / rawA0;
        this.a1 = rawA1 / rawA0;
        this.a2 = rawA2 / rawA0;
    }

    public void reset() {
        x1 = 0.0;
        x2 = 0.0;
        y1 = 0.0;
        y2 = 0.0;
        noiseFloorRms = 240.0;
    }

    /**
     * Applies pocket high-pass anti-friction filter and vocal gain in-place when enabled,
     * then returns the frame RMS amplitude (0..32768).
     */
    public double processFrame(short[] pcm, int length, boolean applyPocketFilter) {
        double sumSquares = 0.0;
        for (int i = 0; i < length; i++) {
            double sample = pcm[i];
            if (applyPocketFilter) {
                double filtered = b0 * sample + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
                x2 = x1;
                x1 = sample;
                y2 = y1;
                y1 = filtered;

                double boosted = filtered * POCKET_VOCAL_GAIN;
                if (boosted > 32767.0) {
                    boosted = 32767.0;
                } else if (boosted < -32768.0) {
                    boosted = -32768.0;
                }
                pcm[i] = (short) Math.round(boosted);
                sample = boosted;
            }
            sumSquares += sample * sample;
        }
        return length > 0 ? Math.sqrt(sumSquares / length) : 0.0;
    }

    /**
     * Evaluates whether the current audio frame contains active human speech using an adaptive noise floor.
     */
    public boolean isSpeech(double frameRms) {
        double dynamicThreshold = Math.max(MIN_SPEECH_RMS, noiseFloorRms * 2.15);
        boolean speech = frameRms >= dynamicThreshold;
        if (!speech) {
            // Slowly adapt ambient noise floor during non-speech frames
            noiseFloorRms = noiseFloorRms * 0.94 + Math.min(frameRms, 1200.0) * 0.06;
        }
        return speech;
    }

    /**
     * Extracts 14 normalized waveform bars (0.14 .. 0.98) for the UI visualizer.
     */
    public float[] computeWaveBars(short[] pcm, int length, int barCount) {
        float[] bars = new float[barCount];
        if (length <= 0 || barCount <= 0) {
            return bars;
        }
        int step = Math.max(1, length / barCount);
        for (int b = 0; b < barCount; b++) {
            int start = b * step;
            int end = Math.min(length, start + step);
            double sum = 0.0;
            int count = 0;
            for (int i = start; i < end; i++) {
                sum += Math.abs(pcm[i]);
                count++;
            }
            double avg = count > 0 ? sum / count : 0.0;
            float normalized = (float) Math.min(0.98, Math.max(0.14, (avg / 4800.0) + 0.14));
            bars[b] = normalized;
        }
        return bars;
    }
}
