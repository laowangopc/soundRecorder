import { AppIcon } from './AppIcon';

interface SettingsViewProps {
  thresholdSec: number;
  pocketDenoiseEnabled: boolean;
  backgroundKeepAliveEnabled: boolean;
  onChangeThreshold: (sec: number) => void;
  onTogglePocketDenoise: () => void;
  onToggleBackgroundKeepAlive: () => void;
  onBack: () => void;
}

const THRESHOLD_OPTIONS = [3, 5, 8, 12];

export function SettingsView({
  thresholdSec,
  pocketDenoiseEnabled,
  backgroundKeepAliveEnabled,
  onChangeThreshold,
  onTogglePocketDenoise,
  onToggleBackgroundKeepAlive,
  onBack,
}: SettingsViewProps) {
  const activeIndex = Math.max(0, THRESHOLD_OPTIONS.indexOf(thresholdSec));

  return (
    <section id="view-settings" className="min-h-screen flex flex-col justify-between">
      <header className="sticky top-0 z-20 glass-bar border-b px-4 md:px-8 py-3.5 flex items-center gap-3">
        <button
          id="settings-back-btn"
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="btn-3d-surface inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <AppIcon name="arrow_back" size={19} className="text-ink" />
        </button>
        <div>
          <h1 className="font-headline text-[16px] leading-6 font-bold text-ink">
            智能录音与静音设置
          </h1>
          <p className="font-body text-[12px] leading-4 text-ink-muted">
            修改后立即同步到录音页
          </p>
        </div>
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 md:py-8 flex flex-col gap-5 max-w-2xl w-full mx-auto">
        <article className="animate-card-enter w-full rounded-[26px] card-ceramic p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-[12px] bg-brand-soft text-brand-deep">
                <AppIcon name="timer" size={19} />
              </span>
              <h2 className="font-title text-[16px] leading-6 font-bold text-ink">
                静音容忍时长
              </h2>
            </div>
            <span
              id="set-wait-val"
              className="font-mono text-[13px] leading-5 font-bold text-brand-deep tabular-nums"
            >
              {thresholdSec} 秒后暂停
            </span>
          </div>

          <div className="relative rounded-[20px] surface-well p-1.5 grid grid-cols-4">
            <span
              aria-hidden="true"
              className="spring-slider pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc(25%-3px)] rounded-[14px] btn-3d-brand"
              style={{
                transform: `translateX(${activeIndex * 100}%)`,
              }}
            />
            {THRESHOLD_OPTIONS.map((sec) => {
              const active = sec === thresholdSec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onChangeThreshold(sec)}
                  className={`proto-wait-chip relative z-10 min-h-[46px] py-2.5 rounded-[14px] text-center transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    active ? 'text-white' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <span className="font-label text-[13px] leading-4 font-semibold tabular-nums whitespace-nowrap">
                    {sec} 秒
                  </span>
                </button>
              );
            })}
          </div>

          <p className="font-body text-[13.5px] leading-[21px] text-ink-secondary">
            连续无人声超过设定秒数即自动暂停写入，检测到说话立刻恢复并自动回补前 0.8 秒缓冲音频，防止每句话首字漏录。
          </p>
        </article>

        {/* Pocket & Background Screen-Off Capture Optimizations */}
        <article
          style={{ animationDelay: '60ms' }}
          className="animate-card-enter w-full rounded-[26px] card-ceramic p-6 flex flex-col gap-4"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-[12px] bg-voice-soft text-voice">
              <AppIcon name="checkroom" size={19} />
            </span>
            <div>
              <h2 className="font-title text-[16px] leading-6 font-bold text-ink">
                口袋与息屏后台拾音
              </h2>
              <p className="font-body text-[12px] leading-4 text-ink-muted">
                适用于将手机息屏放入口袋或随身记录日常谈话
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-[18px] surface-well p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-title text-[14.5px] leading-5 font-bold text-ink">
                  口袋抗摩擦降噪滤波
                </p>
                <p className="font-body text-[12.5px] leading-4 text-ink-muted mt-0.5">
                  开启 180Hz 高通滤波与人声增益，压制隔衣摩擦低频闷响
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pocketDenoiseEnabled}
                aria-label="口袋抗摩擦降噪滤波"
                onClick={onTogglePocketDenoise}
                className={`relative inline-flex items-center w-12 h-7 rounded-full p-0.5 shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  pocketDenoiseEnabled ? 'bg-brand' : 'bg-ink-muted/30'
                }`}
              >
                <span
                  className="spring-slider block w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(16,35,32,0.22)]"
                  style={{
                    transform: pocketDenoiseEnabled ? 'translateX(20px)' : 'translateX(0px)',
                  }}
                />
              </button>
            </div>

            <div className="rounded-[18px] surface-well p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-title text-[14.5px] leading-5 font-bold text-ink">
                  息屏后台录音（前台通知常驻）
                </p>
                <p className="font-body text-[12.5px] leading-4 text-ink-muted mt-0.5">
                  启用安卓前台音频服务，开始录音后可直接锁屏放入口袋持续收音
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={backgroundKeepAliveEnabled}
                aria-label="息屏后台录音（前台通知常驻）"
                onClick={onToggleBackgroundKeepAlive}
                className={`relative inline-flex items-center w-12 h-7 rounded-full p-0.5 shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  backgroundKeepAliveEnabled ? 'bg-brand' : 'bg-ink-muted/30'
                }`}
              >
                <span
                  className="spring-slider block w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(16,35,32,0.22)]"
                  style={{
                    transform: backgroundKeepAliveEnabled ? 'translateX(20px)' : 'translateX(0px)',
                  }}
                />
              </button>
            </div>
          </div>
        </article>
      </main>
    </section>
  );
}
