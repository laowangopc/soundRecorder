import { AppIcon } from './AppIcon';

interface ShortAlertModalProps {
  open: boolean;
  onContinue: () => void;
  onSaveAnyway: () => void;
  onDiscard: () => void;
}

export function ShortAlertModal({
  open,
  onContinue,
  onSaveAnyway,
  onDiscard,
}: ShortAlertModalProps) {
  if (!open) return null;

  return (
    <div
      id="short-alert-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="short-alert-title"
      className="animate-modal-backdrop fixed inset-0 z-30 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-md"
    >
      <article className="animate-modal-pop w-full max-w-sm rounded-[28px] card-ceramic p-6 flex flex-col gap-5">
        <header className="flex flex-col items-center text-center gap-2.5">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-[18px] bg-coral-soft text-coral shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_12px_-4px_rgba(224,90,71,0.22)]">
            <AppIcon name="voice_over_off" size={24} />
          </span>
          <h2
            id="short-alert-title"
            className="font-headline text-[18px] leading-[26px] font-bold text-ink"
          >
            有效人声过短，确定结束吗？
          </h2>
          <p className="font-body text-[13.5px] leading-[21px] text-ink-secondary">
            当前有效人声不足 5 秒，可能无法生成完整录音整理与要点。
          </p>
        </header>
        <footer className="flex flex-col gap-2.5">
          <button
            id="alert-continue-btn"
            type="button"
            onClick={onContinue}
            className="w-full min-h-[46px] py-2.5 rounded-[16px] btn-3d-brand font-label text-[14px] leading-5 font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            继续录音
          </button>
          <button
            id="alert-save-btn"
            type="button"
            onClick={onSaveAnyway}
            className="w-full min-h-[46px] py-2.5 rounded-[16px] btn-3d-surface font-label text-[14px] leading-5 font-semibold text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            仍要保存并生成
          </button>
          <button
            id="alert-discard-btn"
            type="button"
            onClick={onDiscard}
            className="w-full min-h-[44px] py-2 rounded-[16px] text-coral-ink hover:bg-coral-soft/80 active:scale-[0.98] transition-all duration-150 font-label text-[14px] leading-5 font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            放弃本次录音
          </button>
        </footer>
      </article>
    </div>
  );
}
