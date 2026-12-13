import { SCENE_PRESETS } from '../data/initialMeetings';
import { RecordingScene, TranscriptEntry, VadMode, ViewName } from '../types';
import { formatHhMmSs, formatMmSs } from '../utils/formatTime';
import { AppIcon } from './AppIcon';

interface RecordingViewProps {
  scene: RecordingScene;
  pocketDenoiseEnabled: boolean;
  backgroundKeepAliveEnabled: boolean;
  backgroundKeepAliveReady: boolean;
  thresholdSec: number;
  totalSec: number;
  voiceSec: number;
  silenceSec: number;
  vadMode: VadMode;
  isManualPaused: boolean;
  micActive: boolean;
  waveLevels: number[];
  liveTranscript: TranscriptEntry[];
  interimText: string;
  continuousSilenceSec: number;
  onCollapseToHome: () => void;
  onNavigate: (view: ViewName) => void;
  onToggleSimVad: () => void;
  onToggleManualPause: () => void;
  onRequestEnd: () => void;
}

export function RecordingView({
  scene,
  pocketDenoiseEnabled,
  backgroundKeepAliveEnabled,
  backgroundKeepAliveReady,
  thresholdSec,
  totalSec,
  voiceSec,
  silenceSec,
  vadMode,
  isManualPaused,
  micActive,
  waveLevels,
  liveTranscript,
  interimText,
  continuousSilenceSec,
  onCollapseToHome,
  onNavigate,
  onToggleSimVad,
  onToggleManualPause,
  onRequestEnd,
}: RecordingViewProps) {
  const preset = SCENE_PRESETS[scene];
  const isActivelyRecordingVoice = vadMode === 'voice';

  const pillText =
    vadMode === 'manual-paused'
      ? '已人工暂停 · 点击恢复自动'
      : vadMode === 'voice'
        ? '自动检测 · 有人声录制中'
        : '自动判断 · 无人声已暂停';

  const pillIcon = vadMode === 'voice' ? 'graphic_eq' : 'pause_circle';

  const captionText =
    vadMode === 'manual-paused'
      ? '已人工暂停，点击「恢复自动」交回人声检测'
      : vadMode === 'voice'
        ? micActive && continuousSilenceSec > 0
          ? `正在写入有效人声 · 静音 ${continuousSilenceSec}s/${thresholdSec}s`
          : '正在写入有效人声 · 点击上方状态按钮可模拟静音切换'
        : '连续无人声已自动暂停，检测到说话立即恢复';

  const subtitleText =
    scene === 'pocket' && pocketDenoiseEnabled
      ? '口袋抗摩擦低频滤波 · 支持息屏后台收音'
      : micActive
        ? '麦克风实时监测 · 0.8s 防漏字缓冲'
        : `${preset.acousticNote} · 全程自动人声判断`;

  return (
    <section id="view-recording" className="min-h-screen flex flex-col justify-between">
      <header className="sticky top-0 z-20 glass-bar border-b px-4 md:px-8 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onCollapseToHome}
            aria-label="收起返回首页"
            className="btn-3d-surface inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <AppIcon name="keyboard_arrow_down" size={22} className="text-ink" />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-[16px] leading-6 font-bold text-ink truncate">
              {preset.label}录音 · 实时进行中
            </h1>
            <p className="font-body text-[12px] leading-4 text-ink-muted truncate">
              {subtitleText}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="btn-3d-surface inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <AppIcon name="tune" size={16} className="text-brand" />
          <span id="rec-threshold-label" className="font-label text-[12px] leading-4 font-semibold text-ink whitespace-nowrap">
            静音 {thresholdSec}s 暂停
          </span>
        </button>
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Focus Timer + Live Auto VAD Dimensional Card */}
        <article
          id="vad-card"
          className="lg:col-span-6 w-full rounded-[28px] card-ceramic p-6 md:p-7 flex flex-col items-center gap-5 relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full blur-3xl transition-colors duration-300 ${
              isActivelyRecordingVoice ? 'bg-voice-bright/16' : 'bg-ink-muted/10'
            }`}
          />

          <button
            id="sim-toggle-pill"
            type="button"
            onClick={onToggleSimVad}
            disabled={isManualPaused}
            aria-label="点击模拟无人声或恢复人声"
            className="relative min-h-[42px] inline-flex items-center cursor-pointer active:scale-[0.97] transition-transform disabled:cursor-not-allowed disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand rounded-full"
          >
            <span
              id="sim-pill-bg"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-200 ${
                isActivelyRecordingVoice
                  ? 'bg-voice-soft text-voice-ink border-voice/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_4px_12px_-4px_rgba(5,150,105,0.22)]'
                  : 'bg-surface-well text-ink-secondary border-hairline shadow-[inset_0_1px_2px_rgba(16,35,32,0.06)]'
              }`}
            >
              <span id="sim-pill-icon" className="inline-flex items-center">
                <AppIcon
                  name={pillIcon}
                  size={16}
                  className={isActivelyRecordingVoice ? 'text-voice' : 'text-ink-muted'}
                />
              </span>
              <span id="sim-pill-text" className="font-label text-[13px] leading-4 font-semibold whitespace-nowrap">
                {pillText}
              </span>
            </span>
          </button>

          <div className="relative flex flex-col items-center gap-1.5 py-1">
            <p
              id="rec-total-timer"
              className="font-display text-[44px] leading-[52px] tracking-[-0.03em] font-bold text-ink tabular-nums"
            >
              {formatHhMmSs(totalSec)}
            </p>
            <span
              id="rec-caption"
              className="font-body text-[13px] leading-5 text-ink-secondary text-center max-w-sm"
            >
              {captionText}
            </span>
          </div>

          <div
            id="waveform-strip"
            className="relative w-full h-20 rounded-[20px] surface-well px-4 flex items-center justify-center gap-1.5"
            aria-hidden="true"
          >
            {waveLevels.map((level, idx) => (
              <span
                key={idx}
                className={`wave-bar w-1.5 h-14 rounded-full ${
                  isActivelyRecordingVoice
                    ? 'bg-gradient-to-t from-brand via-voice-bright to-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.28)]'
                    : 'bg-ink-muted/35 opacity-45'
                }`}
                style={{
                  transform: `scaleY(${isActivelyRecordingVoice ? level : 0.16})`,
                }}
              />
            ))}
          </div>

          <div className="w-full grid grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-[18px] surface-well p-4 flex flex-col gap-1">
              <span className="font-label text-[12px] leading-4 font-medium text-ink-muted">
                有效人声时长
              </span>
              <span
                id="rec-voice-timer"
                className="font-mono text-[20px] leading-7 font-bold text-ink tabular-nums"
              >
                {formatMmSs(voiceSec)}
              </span>
            </div>
            <div className="rounded-[18px] surface-well p-4 flex flex-col gap-1">
              <span className="font-label text-[12px] leading-4 font-medium text-ink-muted">
                已跳过静音
              </span>
              <span
                id="rec-silence-timer"
                className="font-mono text-[20px] leading-7 font-bold text-brand-deep tabular-nums"
              >
                {formatMmSs(silenceSec)}
              </span>
            </div>
          </div>

          {/* Native Android Foreground Service Screen-Off Background Recording Status */}
          {backgroundKeepAliveEnabled && (
            <div
              id="bg-keepalive-strip"
              className="w-full rounded-[16px] bg-surface-soft/85 border border-hairline px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-[10px] shrink-0 ${
                    backgroundKeepAliveReady
                      ? 'bg-voice-soft text-voice'
                      : 'bg-brand-soft text-brand-deep'
                  }`}
                >
                  <AppIcon
                    name={backgroundKeepAliveReady ? 'verified_user' : 'notifications_active'}
                    size={17}
                  />
                </span>
                <div className="min-w-0">
                  <p className="font-label text-[12.5px] leading-4 font-semibold text-ink truncate">
                    {backgroundKeepAliveReady
                      ? '息屏后台录音已保活'
                      : '支持息屏后台录音（前台通知常驻）'}
                  </p>
                  <p className="font-body text-[11.5px] leading-4 text-ink-muted truncate">
                    {backgroundKeepAliveReady
                      ? '可直接锁屏放入口袋，后台持续监听人声不中断'
                      : '建议开启通知栏保活与忽略电池优化，息屏更稳定'}
                  </p>
                </div>
              </div>
              {!backgroundKeepAliveReady && (
                <button
                  id="rec-open-perms-btn"
                  type="button"
                  onClick={() => onNavigate('permissions')}
                  className="btn-3d-surface min-h-[34px] px-3 py-1 rounded-full font-label text-[11.5px] leading-4 font-semibold text-brand-deep shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  去开启
                </button>
              )}
            </div>
          )}
        </article>

        {/* Live Transcript Ceramic Card */}
        <article className="lg:col-span-6 w-full rounded-[28px] card-ceramic p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2 pb-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-brand-soft text-brand-deep">
                <AppIcon name="subtitles" size={17} />
              </span>
              <h2 className="font-title text-[16px] leading-6 font-bold text-ink">
                实时转写预览
              </h2>
            </div>
            <span className="font-label text-[12px] leading-4 font-medium text-voice">
              {scene === 'pocket' && pocketDenoiseEnabled ? '口袋抗摩擦降噪中' : '自动过滤环境音'}
            </span>
          </header>

          <div id="live-transcript-box" className="flex flex-col gap-3 max-h-[360px] overflow-y-auto pr-1">
            <p className="font-body text-[13.5px] leading-[22px] text-ink-muted text-pretty">
              {scene === 'pocket'
                ? '已进入口袋随身监听，可直接息屏放入口袋；系统自动压制衣物摩擦噪声，仅在检测到交谈人声时写入并转写。'
                : '已进入实时人声监听状态，仅在检测到说话时写入音频并实时转写。'}
            </p>

            {liveTranscript.map((item) =>
              item.type === 'silence-gap' ? (
                <div key={item.id} className="animate-card-enter flex items-center gap-3 py-1">
                  <span className="h-px flex-1 bg-hairline" />
                  <span className="font-label text-[12px] leading-4 font-medium text-ink-muted shrink-0">
                    {item.text}
                  </span>
                  <span className="h-px flex-1 bg-hairline" />
                </div>
              ) : (
                <div key={item.id} className="animate-card-enter rounded-[16px] surface-well px-4 py-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-label text-[12px] leading-4 font-semibold text-brand-deep">
                      {item.speaker}
                    </span>
                    {item.timestamp && (
                      <span className="font-mono text-[11px] leading-4 text-ink-muted tabular-nums">
                        {item.timestamp}
                      </span>
                    )}
                  </div>
                  <p className="font-body text-[14px] leading-[22px] text-ink text-pretty">
                    {item.text}
                  </p>
                </div>
              )
            )}

            {interimText && (
              <p className="font-body text-[14px] leading-[22px] text-ink-secondary italic px-1">
                {interimText}…
              </p>
            )}
          </div>
        </article>
      </main>

      {/* Bottom Action Footer */}
      <footer className="sticky bottom-0 z-20 glass-bar border-t px-4 md:px-8 py-3.5">
        <div className="flex items-center gap-3.5">
          <button
            id="proto-manual-pause-btn"
            type="button"
            onClick={onToggleManualPause}
            className="btn-3d-surface min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[18px] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span id="proto-manual-icon" className="inline-flex items-center">
              <AppIcon
                name={isManualPaused ? 'play_arrow' : 'pause'}
                size={19}
                className={isManualPaused ? 'text-voice' : 'text-brand-deep'}
              />
            </span>
            <span id="proto-manual-label" className="font-label text-[14px] leading-5 font-semibold text-ink whitespace-nowrap">
              {isManualPaused ? '恢复自动' : '手动暂停'}
            </span>
          </button>

          <button
            id="proto-end-btn"
            type="button"
            onClick={onRequestEnd}
            className="flex-1 min-h-[50px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[18px] btn-3d-coral cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            <AppIcon name="stop_circle" size={19} />
            <span className="font-label text-[15px] leading-5 font-semibold whitespace-nowrap">
              结束录音
            </span>
          </button>
        </div>
      </footer>
    </section>
  );
}
