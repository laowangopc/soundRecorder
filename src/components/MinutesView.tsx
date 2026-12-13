import { useEffect, useRef, useState } from 'react';
import { SCENE_PRESETS } from '../data/initialMeetings';
import { Meeting } from '../types';
import {
  buildMeetingMarkdown,
  downloadMeetingMarkdown,
  downloadMeetingPdf,
} from '../utils/exportMinutes';
import { formatMmSs } from '../utils/formatTime';
import {
  PLAYBACK_RATES,
  PlaybackRate,
  advanceSimulatedTime,
  calculateRemainingReviewSec,
  formatPlaybackRate,
} from '../utils/playback';
import { AppIcon } from './AppIcon';
import { MeetingKeywordInsights } from './MeetingKeywordInsights';

interface MinutesViewProps {
  meeting: Meeting;
  onBack: () => void;
  onToggleTodo: (meetingId: string, todoId: string) => void;
}

export function MinutesView({ meeting, onBack, onToggleTodo }: MinutesViewProps) {
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript'>('summary');
  const [copied, setCopied] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  // Audio playback & speed state
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [audioDurationSec, setAudioDurationSec] = useState(meeting.voiceDurationSec);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const totalDurationSec = Math.max(1, audioDurationSec || meeting.voiceDurationSec);
  const rateIndex = Math.max(0, PLAYBACK_RATES.indexOf(playbackRate));
  const progressPct = Math.min(100, (currentTimeSec / totalDurationSec) * 100);
  const remainingReviewSec = calculateRemainingReviewSec(
    totalDurationSec,
    currentTimeSec,
    playbackRate
  );

  // Reset playback cleanly when switching meetings
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTimeSec(0);
    setAudioDurationSec(meeting.voiceDurationSec);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [meeting.id, meeting.voiceDurationSec]);

  // Sync playbackRate immediately to HTMLAudioElement when available
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, meeting.audioUrl]);

  // Simulated playback clock when reviewing meetings without a live session audio blob
  useEffect(() => {
    if (meeting.audioUrl || !isPlaying) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const prev = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const deltaRealSec = (now - prev) / 1000;

      setCurrentTimeSec((curr) => {
        const { nextSec, finished } = advanceSimulatedTime(
          curr,
          deltaRealSec,
          playbackRate,
          totalDurationSec
        );
        if (finished) {
          setIsPlaying(false);
        }
        return nextSec;
      });
    }, 120);

    return () => {
      window.clearInterval(timer);
    };
  }, [isPlaying, meeting.audioUrl, playbackRate, totalDurationSec]);

  const handleTogglePlay = async () => {
    if (meeting.audioUrl && audioRef.current) {
      const audio = audioRef.current;
      audio.playbackRate = playbackRate;
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        if (currentTimeSec >= totalDurationSec - 0.15) {
          audio.currentTime = 0;
          setCurrentTimeSec(0);
        }
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
      return;
    }

    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentTimeSec >= totalDurationSec - 0.15) {
        setCurrentTimeSec(0);
      }
      setIsPlaying(true);
    }
  };

  const handleSeek = (nextSec: number) => {
    const clamped = Math.min(totalDurationSec, Math.max(0, nextSec));
    setCurrentTimeSec(clamped);
    if (meeting.audioUrl && audioRef.current) {
      audioRef.current.currentTime = clamped;
    }
  };

  const handleSelectRate = (rate: PlaybackRate) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  // Close export popover on outside click or Escape key
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(ev.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showExportToast = (message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setExportToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setExportToast(null);
    }, 2400);
  };

  const handleExportMarkdown = () => {
    setExportMenuOpen(false);
    const filename = downloadMeetingMarkdown(meeting);
    showExportToast(`已导出 Markdown：${filename}`);
  };

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setExportMenuOpen(false);
    try {
      const filename = await downloadMeetingPdf(meeting);
      showExportToast(`已导出 PDF：${filename}`);
    } catch {
      showExportToast('PDF 导出失败，请重试');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildMeetingMarkdown(meeting));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const completedCount = meeting.todos.filter((t) => t.done).length;
  const sceneMeta = SCENE_PRESETS[meeting.scene] ?? SCENE_PRESETS.meeting;

  return (
    <section id="view-minutes" className="min-h-screen flex flex-col justify-between">
      <header className="sticky top-0 z-20 glass-bar border-b px-4 md:px-8 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回首页"
            className="btn-3d-surface inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <AppIcon name="arrow_back" size={19} className="text-ink" />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-[16px] leading-6 font-bold text-ink truncate">
              {meeting.title}
            </h1>
            <p
              id="min-stats-line"
              className="font-body text-[12px] leading-4 text-ink-muted tabular-nums truncate"
            >
              {sceneMeta.shortLabel} · 有效人声 {formatMmSs(meeting.voiceDurationSec)}（已跳过静音{' '}
              {formatMmSs(meeting.silenceSkippedSec)}）
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="复制纪要文本"
            className="btn-3d-surface inline-flex items-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <AppIcon
              name={copied ? 'check' : 'content_copy'}
              size={15}
              className={copied ? 'text-voice' : 'text-brand-deep'}
            />
            <span className="hidden sm:inline font-label text-[12px] leading-4 font-semibold text-ink whitespace-nowrap">
              {copied ? '已复制' : '复制整理'}
            </span>
          </button>

          <div ref={exportMenuRef} className="relative">
            <button
              id="minutes-export-trigger"
              type="button"
              disabled={exportingPdf}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              aria-label="导出录音整理"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="btn-3d-brand inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-full shrink-0 cursor-pointer disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <AppIcon name={exportingPdf ? 'progress_activity' : 'download'} size={16} />
              <span className="font-label text-[12px] leading-4 font-semibold whitespace-nowrap">
                {exportingPdf ? '生成中...' : '导出'}
              </span>
              <AppIcon
                name="expand_more"
                size={15}
                className={`transition-transform duration-150 ${exportMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {exportMenuOpen && (
              <div
                id="minutes-export-menu"
                role="menu"
                aria-label="选择导出格式"
                className="animate-modal-pop absolute right-0 top-[calc(100%+10px)] w-[264px] max-w-[calc(100vw-32px)] rounded-[22px] card-ceramic p-2 z-30 flex flex-col gap-1"
              >
                <button
                  id="export-markdown-btn"
                  type="button"
                  role="menuitem"
                  onClick={handleExportMarkdown}
                  className="w-full min-h-[54px] px-3 py-2.5 rounded-[14px] hover:bg-surface-well active:scale-[0.99] transition-all duration-150 flex items-center gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-[11px] bg-brand-soft text-brand-deep shrink-0">
                    <AppIcon name="description" size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-label text-[13.5px] leading-5 font-semibold text-ink">
                      导出 Markdown (.md)
                    </span>
                    <span className="block font-body text-[11.5px] leading-4 text-ink-muted truncate">
                      含待办勾选框与完整原声转写
                    </span>
                  </span>
                </button>

                <button
                  id="export-pdf-btn"
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExportPdf()}
                  className="w-full min-h-[54px] px-3 py-2.5 rounded-[14px] hover:bg-surface-well active:scale-[0.99] transition-all duration-150 flex items-center gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-[11px] bg-coral-soft text-coral shrink-0">
                    <AppIcon name="picture_as_pdf" size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-label text-[13.5px] leading-5 font-semibold text-ink">
                      导出 PDF (.pdf)
                    </span>
                    <span className="block font-body text-[11.5px] leading-4 text-ink-muted truncate">
                      A4 清晰排版 · 适合归档分享
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 md:py-8 flex flex-col gap-5 max-w-4xl w-full mx-auto">
        {/* Dimensional Pure-Voice Audio Playback Deck with 1.0x / 1.25x / 1.5x / 2.0x Speed Control */}
        <article
          id="minutes-audio-player"
          className="w-full rounded-[24px] card-ceramic p-4 md:p-5 flex flex-col gap-4"
        >
          {meeting.audioUrl && (
            <audio
              ref={audioRef}
              src={meeting.audioUrl}
              preload="metadata"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) {
                  setAudioDurationSec(dur);
                }
                e.currentTarget.playbackRate = playbackRate;
              }}
              onTimeUpdate={(e) => {
                setCurrentTimeSec(e.currentTarget.currentTime);
              }}
              onEnded={() => {
                setIsPlaying(false);
              }}
              className="hidden"
            />
          )}

          <div className="flex flex-col md:flex-row md:items-center gap-4">
            {/* Play/Pause + Scrubber */}
            <div className="flex items-center gap-3.5 flex-1 min-w-0">
              <button
                id="audio-play-toggle"
                type="button"
                onClick={() => void handleTogglePlay()}
                aria-label={isPlaying ? '暂停回放' : '播放纯人声录音'}
                className="btn-3d-brand inline-flex items-center justify-center w-12 h-12 rounded-full shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <AppIcon name={isPlaying ? 'pause' : 'play_arrow'} size={22} />
              </button>

              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px] leading-4">
                  <span className="font-title font-bold text-ink truncate">
                    纯人声合并录音回放
                  </span>
                  <span
                    id="audio-review-eta"
                    className="font-mono font-medium text-brand-ink tabular-nums shrink-0"
                  >
                    {playbackRate > 1
                      ? `${formatPlaybackRate(playbackRate)} 复盘 · 剩余 ${formatMmSs(remainingReviewSec)}`
                      : `剩余 ${formatMmSs(remainingReviewSec)}`}
                  </span>
                </div>

                {/* Tactile Progress Channel */}
                <div className="relative h-6 flex items-center">
                  <div className="w-full h-2 rounded-full surface-well overflow-hidden pointer-events-none">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand to-voice-bright transition-[width] duration-100 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    id="audio-seek-slider"
                    type="range"
                    min={0}
                    max={totalDurationSec}
                    step={0.1}
                    value={Math.min(totalDurationSec, currentTimeSec)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    aria-label="调整录音回放进度"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 font-mono text-[11px] leading-4 text-ink-muted tabular-nums">
                  <span id="audio-current-time">{formatMmSs(currentTimeSec)}</span>
                  <span id="audio-total-time">{formatMmSs(totalDurationSec)}</span>
                </div>
              </div>
            </div>

            {/* Spring-Sliding Playback Rate Selector (1.0x / 1.25x / 1.5x / 2.0x) */}
            <div className="flex flex-col gap-1 shrink-0 md:w-[236px]">
              <div
                role="group"
                aria-label="录音倍速播放控制"
                className="relative rounded-[16px] surface-well p-1 grid grid-cols-4"
              >
                <span
                  aria-hidden="true"
                  className="spring-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(25%-2px)] rounded-[12px] bg-white border border-hairline shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-2px_rgba(16,48,44,0.16)]"
                  style={{
                    transform: `translateX(${rateIndex * 100}%)`,
                  }}
                />
                {PLAYBACK_RATES.map((rate) => {
                  const active = rate === playbackRate;
                  const label = formatPlaybackRate(rate);
                  return (
                    <button
                      key={rate}
                      type="button"
                      aria-pressed={active}
                      aria-label={`倍速 ${label}`}
                      onClick={() => handleSelectRate(rate)}
                      className={`relative z-10 min-h-[38px] py-1.5 px-1 rounded-[12px] text-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                        active ? 'text-brand-deep' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <span className="font-mono text-[12px] leading-4 font-bold tabular-nums whitespace-nowrap">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </article>

        {/* Silky Spring Segmented Control inside Recessed Track */}
        <nav
          aria-label="纪要视图切换"
          className="relative rounded-[18px] surface-well p-1.5 grid grid-cols-2 max-w-md w-full mx-auto"
        >
          <span
            aria-hidden="true"
            className="spring-slider pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-6px)] rounded-[14px] bg-white border border-hairline shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_10px_-3px_rgba(16,48,44,0.14)]"
            style={{
              transform: activeTab === 'summary' ? 'translateX(0%)' : 'translateX(100%)',
            }}
          />
          <button
            id="min-tab-summary"
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`relative z-10 min-h-[42px] py-2 px-4 rounded-[14px] text-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              activeTab === 'summary' ? 'text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span className="font-label text-[13px] leading-4 font-semibold whitespace-nowrap">
              智能纪要
            </span>
          </button>
          <button
            id="min-tab-transcript"
            type="button"
            onClick={() => setActiveTab('transcript')}
            className={`relative z-10 min-h-[42px] py-2 px-4 rounded-[14px] text-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              activeTab === 'transcript' ? 'text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span className="font-label text-[13px] leading-4 font-semibold whitespace-nowrap">
              原声转写
            </span>
          </button>
        </nav>

        {activeTab === 'summary' ? (
          <div key="summary" id="min-panel-summary" className="animate-view-enter flex flex-col gap-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              <article className="w-full rounded-[26px] card-ceramic p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-brand-soft text-brand-deep">
                      <AppIcon name="lightbulb" size={17} />
                    </span>
                    <h2 className="font-title text-[16px] leading-6 font-bold text-ink">
                      {meeting.scene === 'meeting' ? '核心结论' : '核心要点'}
                    </h2>
                  </div>
                  <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                    {meeting.conclusions.length} 条要点
                  </span>
                </div>
                <ul className="flex flex-col gap-3">
                  {meeting.conclusions.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 font-body text-[14px] leading-[22px] text-ink text-pretty"
                    >
                      <span className="font-mono text-[11px] font-bold text-brand-deep bg-brand-soft rounded-[8px] w-6 h-6 inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="w-full rounded-[26px] card-ceramic p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-voice-soft text-voice">
                      <AppIcon name="task_alt" size={17} />
                    </span>
                    <h2 className="font-title text-[16px] leading-6 font-bold text-ink">
                      待办事项
                    </h2>
                  </div>
                  <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                    {completedCount}/{meeting.todos.length} 已完成
                  </span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {meeting.todos.map((todo) => (
                    <label
                      key={todo.id}
                      className={`group flex items-start gap-3 p-3.5 rounded-[16px] border transition-all duration-150 cursor-pointer min-h-[48px] ${
                        todo.done
                          ? 'bg-surface-soft/70 border-hairline'
                          : 'surface-well hover:border-brand/25'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={todo.done}
                        onChange={() => onToggleTodo(meeting.id, todo.id)}
                        className="mt-0.5 w-4.5 h-4.5 rounded-[5px] border-hairline-strong accent-brand cursor-pointer shrink-0"
                      />
                      <span
                        className={`font-body text-[14px] leading-[22px] transition-colors duration-150 ${
                          todo.done ? 'line-through text-ink-muted' : 'text-ink'
                        }`}
                      >
                        {todo.text}
                      </span>
                    </label>
                  ))}
                </div>
              </article>
            </div>

            <MeetingKeywordInsights meeting={meeting} />
          </div>
        ) : (
          <div
            key="transcript"
            id="min-panel-transcript"
            className="animate-view-enter flex flex-col gap-4"
          >
            <article className="w-full rounded-[26px] card-ceramic p-6 flex flex-col gap-4">
              {meeting.transcript.map((entry) =>
                entry.type === 'silence-gap' ? (
                  <div key={entry.id} className="flex items-center gap-3 py-1">
                    <span className="h-px flex-1 bg-hairline" />
                    <span className="font-label text-[12px] leading-4 font-medium text-ink-muted shrink-0">
                      {entry.text}
                    </span>
                    <span className="h-px flex-1 bg-hairline" />
                  </div>
                ) : (
                  <div key={entry.id} className="rounded-[18px] surface-well p-4 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[12px] leading-4 font-bold text-brand-deep">
                        {entry.speaker}
                      </span>
                      {entry.timestamp && (
                        <span className="font-mono text-[11px] leading-4 text-ink-muted tabular-nums">
                          {entry.timestamp}
                        </span>
                      )}
                    </div>
                    <p className="font-body text-[14px] leading-[22px] text-ink text-pretty">
                      {entry.text}
                    </p>
                  </div>
                )
              )}
            </article>
          </div>
        )}
      </main>

      {exportToast && (
        <div
          id="export-toast"
          role="status"
          aria-live="polite"
          className="animate-modal-pop fixed bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-32px)] rounded-full card-ceramic px-4 py-2.5 flex items-center gap-2 border-brand/20"
        >
          <AppIcon name="check_circle" size={17} className="text-voice" />
          <span className="font-label text-[13px] leading-5 font-semibold text-ink truncate">
            {exportToast}
          </span>
        </div>
      )}
    </section>
  );
}
