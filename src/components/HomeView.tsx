import { useState } from 'react';
import { SCENE_LIST, SCENE_PRESETS } from '../data/initialMeetings';
import { Meeting, RecordingScene, ViewName } from '../types';
import { formatMmSs } from '../utils/formatTime';
import { AppIcon } from './AppIcon';

interface HomeViewProps {
  selectedScene: RecordingScene;
  onSelectScene: (scene: RecordingScene) => void;
  thresholdSec: number;
  meetings: Meeting[];
  isRecordingInBackground: boolean;
  onStartRecording: () => void;
  onResumeRecording: () => void;
  onOpenMeeting: (meetingId: string) => void;
  onNavigate: (view: ViewName) => void;
}

type ListFilter = 'all' | RecordingScene;

export function HomeView({
  selectedScene,
  onSelectScene,
  thresholdSec,
  meetings,
  isRecordingInBackground,
  onStartRecording,
  onResumeRecording,
  onOpenMeeting,
  onNavigate,
}: HomeViewProps) {
  const [listFilter, setListFilter] = useState<ListFilter>('all');

  const activePreset = SCENE_PRESETS[selectedScene];
  const sceneIndex = Math.max(0, SCENE_LIST.findIndex((s) => s.id === selectedScene));
  const totalSavedSec = meetings.reduce((acc, m) => acc + m.silenceSkippedSec, 0);

  const filteredMeetings =
    listFilter === 'all' ? meetings : meetings.filter((m) => m.scene === listFilter);

  const filterTabs: Array<{ id: ListFilter; label: string }> = [
    { id: 'all', label: '全部' },
    { id: 'pocket', label: '口袋谈话' },
    { id: 'meeting', label: '会议' },
    { id: 'casual', label: '随手录' },
  ];

  return (
    <section id="view-home" className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 glass-bar border-b px-4 md:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-[14px] btn-3d-brand shrink-0">
            <AppIcon name="graphic_eq" size={20} />
          </span>
          <div className="min-w-0">
            <h1 className="font-headline text-[20px] leading-6 font-bold tracking-[-0.02em] text-ink truncate">
              声记
            </h1>
            <p className="font-body text-[12px] leading-4 text-ink-muted truncate">
              智能静音随身录音 · 谈话与会议
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('permissions')}
            aria-label="安卓权限与保活"
            title="安卓权限与保活"
            className="btn-3d-surface inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <AppIcon name="shield_lock" size={18} className="text-voice" />
            <span className="hidden sm:inline font-label text-[13px] font-medium text-ink whitespace-nowrap">
              权限保活
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="智能静音设置"
            title="智能静音设置"
            className="btn-3d-surface inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <AppIcon name="tune" size={18} className="text-brand-deep" />
            <span className="hidden sm:inline font-label text-[13px] font-medium text-ink whitespace-nowrap">
              录音设置
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 md:py-9 grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-start">
        {/* Quick Start Dimensional Hero Card with 3-Mode Scene Selector */}
        <article className="animate-card-enter lg:col-span-5 w-full rounded-[28px] card-ceramic p-6 md:p-7 flex flex-col gap-5 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-brand-bright/12 blur-2xl"
          />

          {/* Spring-Sliding 3-Scene Selector */}
          <div
            role="group"
            aria-label="选择录音场景"
            className="relative rounded-[18px] surface-well p-1 grid grid-cols-3"
          >
            <span
              aria-hidden="true"
              className="spring-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.67px)] rounded-[14px] bg-white border border-hairline shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_10px_-3px_rgba(16,48,44,0.14)]"
              style={{
                transform: `translateX(${sceneIndex * 100}%)`,
              }}
            />
            {SCENE_LIST.map((preset) => {
              const active = preset.id === selectedScene;
              return (
                <button
                  key={preset.id}
                  id={`scene-tab-${preset.id}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectScene(preset.id)}
                  className={`relative z-10 min-h-[40px] py-1.5 px-2 rounded-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    active ? 'text-brand-deep' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <AppIcon name={preset.icon} size={15} />
                  <span className="font-label text-[12.5px] leading-4 font-semibold whitespace-nowrap">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clean unboxed acoustic strip */}
          <div className="relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] leading-4 font-medium">
            <div className="flex items-center gap-1.5 text-brand-ink">
              <AppIcon name="hearing" size={15} className="text-brand" />
              <span id="home-threshold-badge" className="font-label whitespace-nowrap">
                静音 {thresholdSec}s 自动暂停
              </span>
            </div>
            <span className="font-mono text-[11.5px] text-ink-muted tabular-nums whitespace-nowrap">
              {activePreset.acousticNote}
            </span>
          </div>

          {/* Sculpted Recessed Mini Acoustic Preview */}
          <div className="relative rounded-[20px] surface-well p-4 flex items-center justify-between gap-4">
            <div className="flex items-end gap-1.5 h-9" aria-hidden="true">
              {[0.38, 0.72, 0.95, 0.54, 0.84, 0.62, 0.42, 0.76, 0.9, 0.48].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-gradient-to-t from-brand to-voice-bright"
                  style={{ height: `${Math.round(h * 34)}px`, opacity: 0.75 + (i % 3) * 0.08 }}
                />
              ))}
            </div>
            <div className="text-right">
              <p className="font-mono text-[18px] leading-6 font-bold text-ink tabular-nums">
                {formatMmSs(totalSavedSec)}
              </p>
              <p className="font-body text-[11px] leading-4 text-ink-muted">
                累计过滤静音时长
              </p>
            </div>
          </div>

          <div className="relative flex flex-col gap-1.5">
            <h2
              id="home-hero-title"
              className="font-headline text-[21px] leading-[29px] font-bold tracking-[-0.02em] text-ink text-balance"
            >
              {activePreset.heroTitle}
            </h2>
            <p className="font-body text-[14px] leading-[22px] text-ink-secondary text-pretty">
              {activePreset.heroDesc}
            </p>
          </div>

          {isRecordingInBackground ? (
            <button
              type="button"
              onClick={onResumeRecording}
              className="relative w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[18px] btn-3d-brand cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <AppIcon name="graphic_eq" size={20} />
              <span className="font-label text-[15px] leading-5 font-semibold whitespace-nowrap">
                返回进行中的录音
              </span>
            </button>
          ) : (
            <button
              id="home-start-btn"
              type="button"
              onClick={onStartRecording}
              className="relative w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[18px] btn-3d-brand cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <AppIcon name="mic" size={20} />
              <span className="font-label text-[15px] leading-5 font-semibold whitespace-nowrap">
                {activePreset.ctaLabel}
              </span>
            </button>
          )}
        </article>

        {/* Recent Recordings List */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div className="flex items-baseline gap-2">
              <h2 className="font-title text-[17px] leading-6 font-bold tracking-[-0.01em] text-ink">
                最近录音记录
              </h2>
              <span className="font-body text-[12px] leading-4 text-ink-muted tabular-nums">
                共 {filteredMeetings.length} 条
              </span>
            </div>

            {/* Interactive Scene Filter Buttons */}
            <div
              role="group"
              aria-label="按场景筛选录音记录"
              className="inline-flex items-center gap-1 p-1 rounded-[14px] surface-well self-start sm:self-auto"
            >
              {filterTabs.map((tab) => {
                const active = listFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setListFilter(tab.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-[10px] font-label text-[12px] leading-4 font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-brand-deep shadow-[0_2px_6px_-2px_rgba(16,48,44,0.14)]'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredMeetings.length === 0 ? (
            <div className="rounded-[22px] card-ceramic p-8 text-center flex flex-col items-center gap-2">
              <AppIcon name="mic_none" size={26} className="text-ink-muted" />
              <p className="font-title text-[14px] font-semibold text-ink">
                该分类暂无录音记录
              </p>
              <p className="font-body text-[13px] text-ink-muted">
                选择左侧模式即可开始新的智能静音录音
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {filteredMeetings.map((meeting, index) => {
                const pendingTodos = meeting.todos.filter((t) => !t.done).length;
                const todoCount = meeting.todos.length;
                const sceneInfo = SCENE_PRESETS[meeting.scene] ?? SCENE_PRESETS.meeting;
                return (
                  <button
                    key={meeting.id}
                    type="button"
                    onClick={() => onOpenMeeting(meeting.id)}
                    style={{ animationDelay: `${Math.min(index * 55, 220)}ms` }}
                    className="animate-card-enter group w-full text-left rounded-[22px] card-ceramic-interactive p-5 flex flex-col gap-3 cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-title text-[16px] leading-6 font-semibold text-ink group-hover:text-brand-deep transition-colors truncate">
                          {meeting.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[13px] leading-5 font-semibold text-voice tabular-nums">
                          {formatMmSs(meeting.voiceDurationSec)}
                        </span>
                        <AppIcon
                          name="chevron_right"
                          size={17}
                          className="text-ink-muted group-hover:text-brand group-hover:translate-x-0.5 transition-all"
                        />
                      </div>
                    </div>

                    <p className="font-body text-[13.5px] leading-[21px] text-ink-secondary text-pretty">
                      {meeting.summaryPreview}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-hairline w-full text-[12px] leading-4">
                      <span className="font-label font-medium text-ink-muted truncate">
                        <span className="text-brand-deep font-semibold">{sceneInfo.shortLabel}</span>
                        {' · '}
                        {meeting.dateLabel}
                        {' · '}
                        <span className={pendingTodos > 0 ? 'text-ink-secondary' : 'text-voice'}>
                          {pendingTodos > 0 ? `${pendingTodos} 项待办` : `${todoCount} 项待办已清`}
                        </span>
                      </span>
                      <span className="font-mono font-medium text-brand-ink tabular-nums shrink-0">
                        跳过静音 {formatMmSs(meeting.silenceSkippedSec)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </section>
  );
}
