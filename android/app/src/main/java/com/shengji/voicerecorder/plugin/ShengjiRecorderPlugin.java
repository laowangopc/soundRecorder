package com.shengji.voicerecorder.plugin;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.shengji.voicerecorder.service.VoiceRecordingService;

/**
 * Capacitor Native Bridge for Shengji Android Screen-Off Background Recording.
 */
@CapacitorPlugin(
    name = "ShengjiRecorder",
    permissions = {
        @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "notification", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class ShengjiRecorderPlugin extends Plugin implements VoiceRecordingService.RecordingListener {

    private PluginCall pendingStopCall;
    private PluginCall pendingStartCall;

    @Override
    public void load() {
        super.load();
        VoiceRecordingService.setListener(this);
    }

    @Override
    protected void handleOnDestroy() {
        VoiceRecordingService.setListener(null);
        super.handleOnDestroy();
    }

    @PluginMethod
    public void startRecording(PluginCall call) {
        if (getPermissionState("mic") != PermissionState.GRANTED) {
            pendingStartCall = call;
            requestPermissionForAlias("mic", call, "onMicPermissionForStart");
            return;
        }
        launchRecordingService(call);
    }

    @PermissionCallback
    private void onMicPermissionForStart(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) {
            launchRecordingService(call);
        } else {
            pendingStartCall = null;
            call.reject("未授予麦克风录音权限，无法启动后台录音");
        }
    }

    private void launchRecordingService(PluginCall call) {
        pendingStartCall = null;
        String scene = call.getString("scene", "pocket");
        int thresholdSec = call.getInt("thresholdSec", 5);
        boolean pocketDenoise = Boolean.TRUE.equals(call.getBoolean("pocketDenoiseEnabled", true));

        Context ctx = getContext();
        Intent intent = new Intent(ctx, VoiceRecordingService.class);
        intent.setAction(VoiceRecordingService.ACTION_START);
        intent.putExtra(VoiceRecordingService.EXTRA_SCENE, scene);
        intent.putExtra(VoiceRecordingService.EXTRA_THRESHOLD_SEC, thresholdSec);
        intent.putExtra(VoiceRecordingService.EXTRA_POCKET_DENOISE, pocketDenoise);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent);
        } else {
            ctx.startService(intent);
        }

        JSObject res = new JSObject();
        res.put("started", true);
        call.resolve(res);
    }

    @PluginMethod
    public void stopRecording(PluginCall call) {
        if (!VoiceRecordingService.isRunning()) {
            JSObject res = new JSObject();
            res.put("audioFilePath", JSONObjectNull());
            res.put("totalSec", 0);
            res.put("voiceSec", 0);
            res.put("silenceSec", 0);
            call.resolve(res);
            return;
        }
        pendingStopCall = call;
        Intent intent = new Intent(getContext(), VoiceRecordingService.class);
        intent.setAction(VoiceRecordingService.ACTION_STOP);
        getContext().startService(intent);
    }

    @PluginMethod
    public void discardRecording(PluginCall call) {
        if (VoiceRecordingService.isRunning()) {
            Intent intent = new Intent(getContext(), VoiceRecordingService.class);
            intent.setAction(VoiceRecordingService.ACTION_DISCARD);
            getContext().startService(intent);
        }
        JSObject res = new JSObject();
        res.put("discarded", true);
        call.resolve(res);
    }

    @PluginMethod
    public void toggleManualPause(PluginCall call) {
        if (VoiceRecordingService.isRunning()) {
            Intent intent = new Intent(getContext(), VoiceRecordingService.class);
            intent.setAction(VoiceRecordingService.ACTION_TOGGLE_PAUSE);
            getContext().startService(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void updateConfig(PluginCall call) {
        if (VoiceRecordingService.isRunning()) {
            Intent intent = new Intent(getContext(), VoiceRecordingService.class);
            intent.setAction(VoiceRecordingService.ACTION_UPDATE_CONFIG);
            if (call.hasOption("thresholdSec")) {
                intent.putExtra(VoiceRecordingService.EXTRA_THRESHOLD_SEC, call.getInt("thresholdSec", 5));
            }
            if (call.hasOption("pocketDenoiseEnabled")) {
                intent.putExtra(
                    VoiceRecordingService.EXTRA_POCKET_DENOISE,
                    Boolean.TRUE.equals(call.getBoolean("pocketDenoiseEnabled", true))
                );
            }
            getContext().startService(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void getPermissionsStatus(PluginCall call) {
        call.resolve(buildPermissionsPayload());
    }

    @SuppressLint("BatteryLife")
    @PluginMethod
    public void requestPermission(PluginCall call) {
        String key = call.getString("permission", "mic");
        if ("mic".equals(key)) {
            requestPermissionForAlias("mic", call, "onPermissionResult");
            return;
        }
        if ("notification".equals(key)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                requestPermissionForAlias("notification", call, "onPermissionResult");
            } else {
                call.resolve(buildPermissionsPayload());
            }
            return;
        }
        if ("battery".equals(key)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                String pkg = getContext().getPackageName();
                if (pm != null && !pm.isIgnoringBatteryOptimizations(pkg)) {
                    Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    intent.setData(Uri.parse("package:" + pkg));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                }
            }
            call.resolve(buildPermissionsPayload());
            return;
        }
        call.resolve(buildPermissionsPayload());
    }

    @PermissionCallback
    private void onPermissionResult(PluginCall call) {
        call.resolve(buildPermissionsPayload());
    }

    private JSObject buildPermissionsPayload() {
        Context ctx = getContext();
        boolean micGranted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED;

        boolean notifGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;

        boolean batteryGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            batteryGranted = pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        }

        JSObject out = new JSObject();
        out.put("mic", micGranted ? "granted" : "pending");
        out.put("notification", notifGranted ? "granted" : "pending");
        out.put("battery", batteryGranted ? "granted" : "pending");
        return out;
    }

    @Override
    public void onTick(
        int totalSec,
        int voiceSec,
        int silenceSec,
        int continuousSilenceSec,
        String vadMode,
        boolean isManualPaused,
        float[] waveLevels
    ) {
        JSObject payload = new JSObject();
        payload.put("totalSec", totalSec);
        payload.put("voiceSec", voiceSec);
        payload.put("silenceSec", silenceSec);
        payload.put("continuousSilenceSec", continuousSilenceSec);
        payload.put("vadMode", vadMode);
        payload.put("isManualPaused", isManualPaused);

        JSArray bars = new JSArray();
        for (float v : waveLevels) {
            bars.put(v);
        }
        payload.put("waveLevels", bars);

        notifyListeners("recorderTick", payload);
    }

    @Override
    public void onSessionFinished(
        @Nullable String audioFilePath,
        int totalSec,
        int voiceSec,
        int silenceSec,
        boolean discarded
    ) {
        JSObject payload = new JSObject();
        payload.put("audioFilePath", audioFilePath);
        payload.put("totalSec", totalSec);
        payload.put("voiceSec", voiceSec);
        payload.put("silenceSec", silenceSec);
        payload.put("discarded", discarded);

        notifyListeners("recorderFinished", payload);

        if (pendingStopCall != null) {
            PluginCall call = pendingStopCall;
            pendingStopCall = null;
            call.resolve(payload);
        }
    }

    @Override
    public void onError(String message) {
        JSObject payload = new JSObject();
        payload.put("message", message);
        notifyListeners("recorderError", payload);
    }

    private static Object JSONObjectNull() {
        return org.json.JSONObject.NULL;
    }
}
