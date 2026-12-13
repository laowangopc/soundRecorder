package com.shengji.voicerecorder;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.shengji.voicerecorder.plugin.ShengjiRecorderPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShengjiRecorderPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
