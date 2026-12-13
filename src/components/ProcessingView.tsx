import { AppIcon } from './AppIcon';

interface ProcessingViewProps {
  percent: number;
  step1Status: string;
  step2Status: string;
  step3Status: string;
}

export function ProcessingView({
  percent,
  step1Status,
  step2Status,
  step3Status,
}: ProcessingViewProps) {
  const steps = [
    { id: 'step1-status', index: '01', label: '合并有效人声片段', status: step1Status },
    { id: 'step2-status', index: '02', label: '发言人区分与标点校对', status: step2Status },
    { id: 'step3-status', index: '03', label: '生成纪要摘要与待办清单', status: step3Status },
  ];

  return (
    <section id="view-processing" className="min-h-screen flex flex-col justify-between">
      <header className="sticky top-0 z-20 glass-bar border-b px-4 md:px-8 py-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-headline text-[16px] leading-6 font-bold text-ink truncate">
            录音已结束 · 正在整理要点
          </h1>
          <p className="font-body text-[12px] leading-4 text-ink-muted">
            完成后将自动跳转到录音整理详情页
          </p>
        </div>
        <span
          id="proc-percent"
          className="font-mono text-[16px] leading-5 font-bold text-brand-deep tabular-nums shrink-0"
        >
          {percent}%
        </span>
      </header>

      <main className="flex-1 px-4 md:px-8 py-10 flex flex-col items-center justify-center">
        <article className="animate-card-enter w-full max-w-lg rounded-[28px] card-ceramic p-7 flex flex-col gap-6 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-48 h-48 rounded-full bg-brand-bright/12 blur-3xl"
          />

          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-[16px] btn-3d-brand shrink-0">
              <AppIcon name="auto_awesome" size={22} />
            </span>
            <div>
              <h2 className="font-headline text-[19px] leading-7 font-bold text-ink">
                正在为你提炼核心要点与纪要
              </h2>
              <p className="font-body text-[13px] leading-5 text-ink-muted">
                仅分析有效人声段落，过滤静音与摩擦杂音
              </p>
            </div>
          </div>

          <div className="w-full h-3.5 rounded-full surface-well p-0.5 overflow-hidden">
            <div
              id="proc-bar"
              className="h-full rounded-full bg-gradient-to-r from-brand to-voice-bright shadow-[0_1px_6px_rgba(13,148,136,0.4)] transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="flex flex-col gap-3">
            {steps.map((step) => {
              const isDone = step.status === '已完成';
              const isActive = step.status.includes('...');
              return (
                <div
                  key={step.id}
                  className={`rounded-[16px] px-4 py-3 flex items-center justify-between gap-3 transition-colors duration-200 ${
                    isActive ? 'surface-well border-brand/20' : 'bg-surface-soft/70 border border-hairline'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-[11px] font-bold shrink-0 transition-colors ${
                        isDone
                          ? 'bg-voice text-white'
                          : isActive
                            ? 'bg-brand text-white'
                            : 'bg-surface-well-deep text-ink-muted'
                      }`}
                    >
                      {isDone ? (
                        <AppIcon name="check" size={13} strokeWidth={2.5} />
                      ) : (
                        step.index
                      )}
                    </span>
                    <span className="font-label text-[14px] leading-5 font-semibold text-ink truncate">
                      {step.label}
                    </span>
                  </div>
                  <span
                    id={step.id}
                    className={`font-label text-[12px] leading-4 font-semibold shrink-0 ${
                      isDone
                        ? 'text-voice'
                        : isActive
                          ? 'text-brand-deep'
                          : 'text-ink-muted'
                    }`}
                  >
                    {step.status}
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </main>
    </section>
  );
}
