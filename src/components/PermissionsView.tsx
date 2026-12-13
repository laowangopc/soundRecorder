import { PermissionsState } from '../types';
import { AppIcon } from './AppIcon';

interface PermissionsViewProps {
  permissions: PermissionsState;
  onTogglePermission: (key: keyof PermissionsState) => void;
  onBack: () => void;
}

const PERMISSION_ITEMS: Array<{
  key: keyof PermissionsState;
  title: string;
  desc: string;
  icon: string;
  pendingLabel: string;
}> = [
  {
    key: 'mic',
    title: '麦克风录音权限',
    desc: '本地实时监测人声波形并过滤静音片段',
    icon: 'mic',
    pendingLabel: '去开启',
  },
  {
    key: 'notification',
    title: '通知栏常驻保活',
    desc: '锁屏或切换应用时保持前台录音状态可见',
    icon: 'notifications_active',
    pendingLabel: '去开启',
  },
  {
    key: 'battery',
    title: '忽略电池优化',
    desc: '防止系统在手机息屏放入口袋或长时间谈话期间休眠录音进程',
    icon: 'battery_charging_full',
    pendingLabel: '去设置',
  },
];

export function PermissionsView({
  permissions,
  onTogglePermission,
  onBack,
}: PermissionsViewProps) {
  return (
    <section id="view-permissions" className="min-h-screen flex flex-col justify-between">
      <header className="sticky top-0 z-20 glass-bar border-b px-4 md:px-8 py-3.5 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回首页"
          className="btn-3d-surface inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <AppIcon name="arrow_back" size={19} className="text-ink" />
        </button>
        <div>
          <h1 className="font-headline text-[16px] leading-6 font-bold text-ink">
            安卓录音权限与保活
          </h1>
          <p className="font-body text-[12px] leading-4 text-ink-muted">
            熄屏或放入口袋时持续监测人声
          </p>
        </div>
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 md:py-8 flex flex-col gap-3.5 max-w-2xl w-full mx-auto">
        {PERMISSION_ITEMS.map((item, idx) => {
          const granted = permissions[item.key] === 'granted';
          return (
            <article
              key={item.key}
              style={{ animationDelay: `${idx * 50}ms` }}
              className="animate-card-enter rounded-[24px] card-ceramic p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`inline-flex items-center justify-center w-11 h-11 rounded-[14px] shrink-0 transition-colors duration-200 ${
                    granted
                      ? 'bg-voice-soft text-voice'
                      : 'bg-surface-well text-ink-muted'
                  }`}
                >
                  <AppIcon name={item.icon} size={20} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-title text-[15px] leading-6 font-bold text-ink truncate">
                    {item.title}
                  </h2>
                  <p className="font-body text-[12.5px] leading-[18px] text-ink-muted text-pretty">
                    {item.desc}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label={`${item.title}：${granted ? '已授权' : item.pendingLabel}`}
                onClick={() => onTogglePermission(item.key)}
                className={`proto-perm-btn min-h-[40px] px-4 py-2 rounded-full font-label text-[12.5px] leading-4 font-semibold shrink-0 whitespace-nowrap transition-all duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  granted
                    ? 'bg-voice-soft text-voice-ink border border-voice/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]'
                    : 'btn-3d-brand'
                }`}
              >
                {granted ? '已授权' : item.pendingLabel}
              </button>
            </article>
          );
        })}
      </main>
    </section>
  );
}
