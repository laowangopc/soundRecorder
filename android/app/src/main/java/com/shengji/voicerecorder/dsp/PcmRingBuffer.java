package com.shengji.voicerecorder.dsp;

/**
 * Fixed-capacity circular PCM ring buffer used as a 0.8-second pre-roll buffer.
 * Ensures the opening syllables of every spoken sentence are preserved when VAD wakes up from silence.
 */
public final class PcmRingBuffer {
    private final short[] buffer;
    private int writeIndex = 0;
    private int count = 0;

    public PcmRingBuffer(int capacitySamples) {
        this.buffer = new short[Math.max(1, capacitySamples)];
    }

    public void push(short[] samples, int length) {
        for (int i = 0; i < length; i++) {
            buffer[writeIndex] = samples[i];
            writeIndex = (writeIndex + 1) % buffer.length;
            if (count < buffer.length) {
                count++;
            }
        }
    }

    /**
     * Drains buffered audio in strict chronological order and clears the buffer.
     */
    public short[] drainChronological() {
        short[] out = new short[count];
        if (count == 0) {
            return out;
        }
        int start = (writeIndex - count + buffer.length) % buffer.length;
        int firstChunk = Math.min(count, buffer.length - start);
        System.arraycopy(buffer, start, out, 0, firstChunk);
        if (count > firstChunk) {
            System.arraycopy(buffer, 0, out, firstChunk, count - firstChunk);
        }
        clear();
        return out;
    }

    public void clear() {
        writeIndex = 0;
        count = 0;
    }
}
