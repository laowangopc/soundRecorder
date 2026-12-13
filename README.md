# 声记（Shengji）— 智能静音随身录音 & Android 原生工程

支持 **口袋谈话 / 会议纪要 / 随手录音** 多场景的智能静音录音应用，已完成前端交互与 Android 原生息屏后台录音引擎开发，可直接下载到本地在 **Antigravity** 中继续迭代，或在 **Android Studio** 中直接打包 `.apk`。

## 快速开始（本地开发）

```bash
# 1. 安装依赖（推荐 Node.js 20 / 22）
npm install

# 2. 启动前端开发预览（默认端口 3000）
npm run dev

# 3. 运行类型检查与核心单元测试
npm run lint
npx tsx --test src/utils/*.test.ts src/native/*.test.ts

# 4. 构建前端并同步到 Android 工程
npm run android:prepare
```

## 项目结构

```text
├── src/
│   ├── App.tsx                           # 主路由状态与本地持久化、原生权限同步
│   ├── index.css                         # 瓷感 3D 视觉系统与纯 GPU CSS 弹簧动效
│   ├── components/
│   │   ├── HomeView.tsx                  # 三场景切换器（口袋谈话/会议纪要/随手录音）与记录筛选
│   │   ├── RecordingView.tsx             # 实时波形、静音跳过计时、安卓息屏保活状态条
│   │   ├── MinutesView.tsx               # 1.0x~2.0x 倍速回放、要点待办、Markdown/PDF 导出
│   │   ├── MeetingKeywordInsights.tsx    # Recharts 高频词频柱状图 + 主题饼图 + 交互式词云
│   │   ├── SettingsView.tsx              # 静音容忍时长、口袋抗摩擦降噪、息屏前台服务开关
│   │   └── PermissionsView.tsx           # 麦克风、通知栏常驻保活、忽略电池优化权限管理
│   ├── hooks/useVoiceRecorder.ts         # 自动区分安卓原生服务与浏览器 Web Audio 降级模式
│   ├── native/androidRecorderBridge.ts   # Capacitor TypeScript 原生桥接层
│   └── utils/                            # 计时格式化、倍速计算、MD/PDF 导出、关键词统计（均含单测）
├── android/                              # 完整 Capacitor 7 Android Gradle 工程（可直接打包 APK）
│   └── app/src/main/java/com/shengji/voicerecorder/
│       ├── MainActivity.java             # 注册 ShengjiRecorderPlugin
│       ├── service/VoiceRecordingService.java   # 息屏后台前台麦克风服务 + WakeLock + 通知栏控制
│       ├── plugin/ShengjiRecorderPlugin.java    # Capacitor 原生插件与安卓运行时权限/电池优化调用
│       └── dsp/
│           ├── PocketAudioProcessor.java        # 180Hz 二阶高通抗摩擦滤波 + 人声增益 + 自适应 VAD
│           ├── PcmRingBuffer.java               # 0.8 秒环形 PCM 预录缓冲（防首字截断）
│           └── WavFileWriter.java               # 16kHz 16-bit 纯人声 WAV 流式写入器
├── capacitor.config.json                 # Capacitor 配置（包名 com.shengji.voicerecorder）
└── ANDROID_BUILD_GUIDE.md                # Android Studio / Gradle 打包 APK 详细步骤
```

## 继续开发注意事项

- **动画与 React 19 兼容性**：界面过渡与微交互统一使用 `src/index.css` 中的纯 GPU CSS 关键帧，不建议引入 `motion/react`（在 Vite 8 + React 19 下易触发重复 React 实例问题）。
- **Capacitor 配置**：使用 `capacitor.config.json` 以避免不同 Node / TypeScript 版本下 CLI 解析 `.ts` 配置失败；修改前端后执行 `npm run android:prepare` 即可将最新产物同步至 `android/app/src/main/assets/public`。
- **原生打包**：详细步骤见 [ANDROID_BUILD_GUIDE.md](./ANDROID_BUILD_GUIDE.md)。
