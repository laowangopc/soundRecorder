# 声记（Shengji）Android 原生 APK 打包说明

本仓库已经完成 **APK 打包前的所有工程与原生开发工作**，包括：

- **前端应用与编译产物**：多场景录音（口袋谈话 / 会议纪要 / 随手录音）、倍速回放（`1.0x / 1.25x / 1.5x / 2.0x`）、高频核心词与主题图表、Markdown / PDF 导出。
- **Capacitor 7 Android 工程**：已生成完整 `/android` Gradle 工程（包名 `com.shengji.voicerecorder`，应用名 `声记`，`compileSdk 35` / `targetSdk 35`）并同步构建产物至 `android/app/src/main/assets/public`。
- **Android 原生息屏后台录音引擎**（`android/app/src/main/java/com/shengji/voicerecorder/`）：
  - `service/VoiceRecordingService.java`：安卓前台音频服务（`foregroundServiceType="microphone"`）+ `PARTIAL_WAKE_LOCK` + 常驻通知栏进度与暂停/结束快捷操作，支持息屏放入口袋后台持续收音。
  - `dsp/PocketAudioProcessor.java`：180Hz 二阶巴特沃斯高通抗摩擦滤波 + 口袋人声增益 + 自适应本地 RMS 静音检测（VAD）。
  - `dsp/PcmRingBuffer.java`：0.8 秒环形 PCM 预录缓冲，开口首字无截断。
  - `dsp/WavFileWriter.java`：流式 16kHz 16-bit 单声道纯人声 WAV 合并写入器。
  - `plugin/ShengjiRecorderPlugin.java`：Capacitor 原生桥接插件，接管录音控制、实时波形与时长推送，以及真实安卓麦克风权限、`POST_NOTIFICATIONS` 与「忽略电池优化」系统跳转。

---

## 最后一步：生成 APK

本地环境只需安装 **Android Studio**（内置 JDK 21 与 Android SDK 35）：

### 方式一：Android Studio 图形化打包（推荐）
1. 如果你修改了前端代码，先在项目根目录执行：
   ```bash
   npm run android:prepare
   ```
2. 在 Android Studio 中点击 **Open**，选择本项目的 `android/` 目录，等待 Gradle 同步完成。
3. 点击顶部菜单 **Build → Build Bundle(s) / APK(s) → Build APK(s)**（调试包）或 **Build → Generate Signed App Bundle / APK...**（正式签名发布包）。

### 方式二：命令行直接生成 APK
在项目根目录执行：
```bash
npm run android:prepare
cd android
./gradlew assembleDebug
```
生成的安装包位置：
- Debug 包：`android/app/build/outputs/apk/debug/app-debug.apk`
- Release 包（配置好签名后执行 `./gradlew assembleRelease`）：`android/app/build/outputs/apk/release/app-release.apk`
