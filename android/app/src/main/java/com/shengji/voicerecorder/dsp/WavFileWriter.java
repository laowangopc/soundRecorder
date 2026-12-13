package com.shengji.voicerecorder.dsp;

import java.io.Closeable;
import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;

/**
 * Streaming 16-bit mono PCM WAV writer that updates RIFF and data chunk sizes cleanly on close.
 */
public final class WavFileWriter implements Closeable {
    private final RandomAccessFile raf;
    private final int sampleRateHz;
    private final int channels;
    private long dataBytesWritten = 0L;
    private boolean closed = false;

    public WavFileWriter(File outputFile, int sampleRateHz, int channels) throws IOException {
        this.sampleRateHz = sampleRateHz;
        this.channels = channels;
        File parent = outputFile.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }
        this.raf = new RandomAccessFile(outputFile, "rw");
        this.raf.setLength(0L);
        writeHeaderPlaceholder();
    }

    private void writeHeaderPlaceholder() throws IOException {
        byte[] header = new byte[44];
        raf.write(header);
    }

    public synchronized void writeSamples(short[] samples, int length) throws IOException {
        if (closed || length <= 0) {
            return;
        }
        byte[] bytes = new byte[length * 2];
        for (int i = 0; i < length; i++) {
            short s = samples[i];
            bytes[i * 2] = (byte) (s & 0xff);
            bytes[i * 2 + 1] = (byte) ((s >> 8) & 0xff);
        }
        raf.write(bytes);
        dataBytesWritten += bytes.length;
    }

    @Override
    public synchronized void close() throws IOException {
        if (closed) {
            return;
        }
        closed = true;
        try {
            writeFinalHeader();
        } finally {
            raf.close();
        }
    }

    private void writeFinalHeader() throws IOException {
        long byteRate = (long) sampleRateHz * channels * 2L;
        int blockAlign = channels * 2;
        long totalDataLen = dataBytesWritten + 36L;

        byte[] header = new byte[44];
        // RIFF
        header[0] = 'R';
        header[1] = 'I';
        header[2] = 'F';
        header[3] = 'F';
        writeIntLE(header, 4, (int) totalDataLen);
        // WAVE
        header[8] = 'W';
        header[9] = 'A';
        header[10] = 'V';
        header[11] = 'E';
        // fmt chunk
        header[12] = 'f';
        header[13] = 'm';
        header[14] = 't';
        header[15] = ' ';
        writeIntLE(header, 16, 16); // PCM subchunk size
        writeShortLE(header, 20, (short) 1); // PCM format
        writeShortLE(header, 22, (short) channels);
        writeIntLE(header, 24, sampleRateHz);
        writeIntLE(header, 28, (int) byteRate);
        writeShortLE(header, 32, (short) blockAlign);
        writeShortLE(header, 34, (short) 16); // bits per sample
        // data chunk
        header[36] = 'd';
        header[37] = 'a';
        header[38] = 't';
        header[39] = 'a';
        writeIntLE(header, 40, (int) dataBytesWritten);

        raf.seek(0L);
        raf.write(header);
    }

    private static void writeIntLE(byte[] buf, int offset, int value) {
        buf[offset] = (byte) (value & 0xff);
        buf[offset + 1] = (byte) ((value >> 8) & 0xff);
        buf[offset + 2] = (byte) ((value >> 16) & 0xff);
        buf[offset + 3] = (byte) ((value >> 24) & 0xff);
    }

    private static void writeShortLE(byte[] buf, int offset, short value) {
        buf[offset] = (byte) (value & 0xff);
        buf[offset + 1] = (byte) ((value >> 8) & 0xff);
    }
}
