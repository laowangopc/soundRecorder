package com.shengji.voicerecorder.service;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.Process;
import android.util.Log;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.shengji.voicerecorder.MainActivity;
import com.shengji.voicerecorder.R;
import com.shengji.voicerecorder.dsp.PcmRingBuffer;
import com.shengji.voicerecorder.dsp.PocketAudioProcessor;
import com.shengji.voicerecorder.dsp.WavFileWriter;
import java.io.File;
import java.io.IOException;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Android Foreground Service for screen-off / pocket voice recording.
 * Runs AudioRecord on a dedicated audio-priority thread with:
 * - PARTIAL_WAKE_LOCK so CPU continues sampling when the screen turns off in a pocket.
 * - 180Hz high-pass anti-friction filter + vocal gain in pocket mode.
 * - 0.8-second circular PCM pre-roll ring buffer so no opening syllables are clipped.
 * - Adaptive local VAD that automatically pauses disk writes during prolonged silence.
 */
public class VoiceRecordingService extends Service {
    private static final String TAG = "ShengjiVoiceService";
    private static final String CHANNEL_ID = "shengji_recording_channel";
    private static final int NOTIFICATION_ID = 4091;

    public static final String ACTION_START = "com.shengji.voicerecorder.ACTION_START";
    public static final String ACTION_STOP = "com.shengji.voicerecorder.ACTION_STOP";
    public static final String ACTION_DISCARD = "com.shengji.voicerecorder.ACTION_DISCARD";
    public static final String ACTION_TOGGLE_PAUSE = "com.shengji.voicerecorder.ACTION_TOGGLE_PAUSE";
    public static final String ACTION_UPDATE_CONFIG = "com.shengji.voicerecorder.ACTION_UPDATE_CONFIG";

    public static final String EXTRA_SCENE = "scene";
    public static final String EXTRA_THRESHOLD_SEC = "thresholdSec";
    public static final String EXTRA_POCKET_DENOISE = "pocketDenoiseEnabled";

    private static final int SAMPLE_RATE_HZ = 16000;
    private static final int FRAME_SAMPLES = 1600; // 100 ms frames at 16 kHz
    private static final int PRE_ROLL_SAMPLES = (int) (SAMPLE_RATE_HZ * 0.8); // 0.8 s ring buffer

    public interface RecordingListener {
        void onTick(
            int totalSec,
            int voiceSec,
            int silenceSec,
            int continuousSilenceSec,
            String vadMode,
            boolean isManualPaused,
            float[] waveLevels
        );

        void onSessionFinished(
            @Nullable String audioFilePath,
            int totalSec,
            int voiceSec,
            int silenceSec,
            boolean discarded
        );

        void onError(String message);
    }

    private static volatile RecordingListener listener;
    private static volatile VoiceRecordingService activeInstance;

    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile String scene = "pocket";
    private volatile int thresholdSec = 5;
    private volatile boolean pocketDenoiseEnabled = true;
    private volatile boolean manualPaused = false;
    private volatile boolean discardOnStop = false;

    private volatile int totalSec = 0;
    private volatile int voiceSec = 0;
    private volatile int silenceSec = 0;
    private volatile int continuousSilenceSec = 0;
    private volatile String vadMode = "voice";

    private Thread captureThread;
    private PowerManager.WakeLock wakeLock;
    private File currentOutputFile;

    public static void setListener(@Nullable RecordingListener nextListener) {
        listener = nextListener;
    }

    public static boolean isRunning() {
        return activeInstance != null && activeInstance.running.get();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_START.equals(action)) {
            scene = intent.getStringExtra(EXTRA_SCENE);
            if (scene == null) {
                scene = "pocket";
            }
            thresholdSec = Math.max(2, intent.getIntExtra(EXTRA_THRESHOLD_SEC, 5));
            pocketDenoiseEnabled = intent.getBooleanExtra(EXTRA_POCKET_DENOISE, true);
            startCaptureSession();
        } else if (ACTION_TOGGLE_PAUSE.equals(action)) {
            manualPaused = !manualPaused;
            vadMode = manualPaused ? "manual-paused" : "voice";
            updateNotification();
        } else if (ACTION_UPDATE_CONFIG.equals(action)) {
            thresholdSec = Math.max(2, intent.getIntExtra(EXTRA_THRESHOLD_SEC, thresholdSec));
            pocketDenoiseEnabled = intent.getBooleanExtra(EXTRA_POCKET_DENOISE, pocketDenoiseEnabled);
            updateNotification();
        } else if (ACTION_DISCARD.equals(action)) {
            discardOnStop = true;
            stopCaptureSession();
        } else if (ACTION_STOP.equals(action)) {
            discardOnStop = false;
            stopCaptureSession();
        }
        return START_NOT_STICKY;
    }

    private void startCaptureSession() {
        if (running.get()) {
            return;
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            notifyError("缺少麦克风录音权限");
            stopSelf();
            return;
        }

        manualPaused = false;
        discardOnStop = false;
        totalSec = 0;
        voiceSec = 0;
        silenceSec = 0;
        continuousSilenceSec = 0;
        vadMode = "voice";

        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }

        acquireWakeLock();

        File recordingsDir = new File(getFilesDir(), "recordings");
        if (!recordingsDir.exists()) {
            recordingsDir.mkdirs();
        }
        currentOutputFile = new File(
            recordingsDir,
            "shengji_" + scene + "_" + System.currentTimeMillis() + ".wav"
        );

        running.set(true);
        captureThread = new Thread(this::runAudioLoop, "ShengjiAudioCapture");
        captureThread.start();
    }

    private void stopCaptureSession() {
        running.set(false);
        if (captureThread != null) {
            try {
                captureThread.join(1500);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            captureThread = null;
        }
        releaseWakeLock();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void runAudioLoop() {
        Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO);

        int minBuf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE_HZ,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        );
        int bufferBytes = Math.max(minBuf * 2, FRAME_SAMPLES * 4);

        AudioRecord recorder = null;
        WavFileWriter wavWriter = null;

        try {
            int audioSource = "pocket".equals(scene)
                ? MediaRecorder.AudioSource.MIC
                : MediaRecorder.AudioSource.VOICE_RECOGNITION;

            recorder = new AudioRecord(
                audioSource,
                SAMPLE_RATE_HZ,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                bufferBytes
            );

            if (recorder.getState() != AudioRecord.STATE_INITIALIZED) {
                notifyError("系统麦克风初始化失败");
                running.set(false);
                return;
            }

            wavWriter = new WavFileWriter(currentOutputFile, SAMPLE_RATE_HZ, 1);
            PocketAudioProcessor dsp = new PocketAudioProcessor(SAMPLE_RATE_HZ, 180.0);
            PcmRingBuffer preRollBuffer = new PcmRingBuffer(PRE_ROLL_SAMPLES);

            short[] frame = new short[FRAME_SAMPLES];
            recorder.startRecording();

            int silentFramesStreak = 0;
            boolean currentlyWritingVoice = true;
            long lastSecondWallMs = System.currentTimeMillis();

            while (running.get()) {
                int read = recorder.read(frame, 0, frame.length);
                if (read <= 0) {
                    continue;
                }

                boolean applyPocket = "pocket".equals(scene) && pocketDenoiseEnabled;
                double rms = dsp.processFrame(frame, read, applyPocket);
                float[] waveBars = dsp.computeWaveBars(frame, read, 24);

                if (manualPaused) {
                    vadMode = "manual-paused";
                    preRollBuffer.clear();
                    currentlyWritingVoice = false;
                } else {
                    boolean speechNow = dsp.isSpeech(rms);
                    if (speechNow) {
                        silentFramesStreak = 0;
                        continuousSilenceSec = 0;
                        if (!currentlyWritingVoice) {
                            // Flush 0.8s pre-roll so opening syllables are preserved
                            short[] preRoll = preRollBuffer.drainChronological();
                            if (preRoll.length > 0) {
                                wavWriter.writeSamples(preRoll, preRoll.length);
                            }
                            currentlyWritingVoice = true;
                        }
                        vadMode = "voice";
                        wavWriter.writeSamples(frame, read);
                    } else {
                        silentFramesStreak++;
                        continuousSilenceSec = silentFramesStreak / 10; // 10 frames/sec
                        if (currentlyWritingVoice) {
                            if (continuousSilenceSec >= thresholdSec) {
                                currentlyWritingVoice = false;
                                vadMode = "auto-paused";
                                preRollBuffer.clear();
                                preRollBuffer.push(frame, read);
                            } else {
                                // Still within silence tolerance window: keep smooth continuity
                                wavWriter.writeSamples(frame, read);
                            }
                        } else {
                            vadMode = "auto-paused";
                            preRollBuffer.push(frame, read);
                        }
                    }
                }

                long now = System.currentTimeMillis();
                if (now - lastSecondWallMs >= 1000L) {
                    lastSecondWallMs += 1000L;
                    totalSec++;
                    if ("voice".equals(vadMode)) {
                        voiceSec++;
                    } else {
                        silenceSec++;
                    }
                    updateNotification();
                }

                RecordingListener cb = listener;
                if (cb != null) {
                    cb.onTick(
                        totalSec,
                        voiceSec,
                        silenceSec,
                        continuousSilenceSec,
                        vadMode,
                        manualPaused,
                        waveBars
                    );
                }
            }
        } catch (IOException | SecurityException e) {
            Log.e(TAG, "Audio capture error", e);
            notifyError("后台录音异常: " + e.getMessage());
        } finally {
            if (recorder != null) {
                try {
                    if (recorder.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                        recorder.stop();
                    }
                } catch (IllegalStateException ignored) {
                }
                recorder.release();
            }
            if (wavWriter != null) {
                try {
                    wavWriter.close();
                } catch (IOException ignored) {
                }
            }

            String finalPath = null;
            if (discardOnStop) {
                if (currentOutputFile != null && currentOutputFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    currentOutputFile.delete();
                }
            } else if (currentOutputFile != null && currentOutputFile.exists()) {
                finalPath = currentOutputFile.getAbsolutePath();
            }

            RecordingListener cb = listener;
            if (cb != null) {
                cb.onSessionFinished(finalPath, totalSec, voiceSec, silenceSec, discardOnStop);
            }
        }
    }

    private void acquireWakeLock() {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "shengji:PocketVoiceWakeLock");
            wakeLock.setReferenceCounted(false);
            // Max 4 hours safety timeout per session
            wakeLock.acquire(4 * 60 * 60 * 1000L);
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        wakeLock = null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "声记息屏后台录音",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("保持手机息屏放入口袋时稳定监听人声并过滤静音");
            channel.setShowBadge(false);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent pauseIntent = new Intent(this, VoiceRecordingService.class);
        pauseIntent.setAction(ACTION_TOGGLE_PAUSE);
        PendingIntent pausePending = PendingIntent.getService(
            this,
            1,
            pauseIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, VoiceRecordingService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(
            this,
            2,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String sceneLabel = "pocket".equals(scene)
            ? "口袋谈话"
            : ("casual".equals(scene) ? "随手录音" : "会议纪要");
        String statusLabel = "voice".equals(vadMode)
            ? "有人声录制中"
            : ("manual-paused".equals(vadMode) ? "已人工暂停" : "无人声自动暂停");
        String contentText = String.format(
            Locale.CHINA,
            "%s · 有效人声 %02d:%02d（已跳过静音 %02d:%02d）",
            statusLabel,
            voiceSec / 60,
            voiceSec % 60,
            silenceSec / 60,
            silenceSec % 60
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("声记 · " + sceneLabel + "（息屏后台保活）")
            .setContentText(contentText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(contentPending)
            .addAction(0, manualPaused ? "恢复自动" : "手动暂停", pausePending)
            .addAction(0, "结束录音", stopPending)
            .build();
    }

    private void updateNotification() {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null && running.get()) {
            manager.notify(NOTIFICATION_ID, buildNotification());
        }
    }

    private void notifyError(String message) {
        RecordingListener cb = listener;
        if (cb != null) {
            cb.onError(message);
        }
    }

    @Override
    public void onDestroy() {
        running.set(false);
        releaseWakeLock();
        activeInstance = null;
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
