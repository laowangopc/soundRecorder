import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Meeting } from '../types';
import { KeywordStat, analyzeMeetingKeywords } from '../utils/keywordAnalytics';
import { AppIcon } from './AppIcon';

interface MeetingKeywordInsightsProps {
  meeting: Meeting;
}

const BAR_COLORS = [
  '#0D9488',
  '#10B981',
  '#14B8A6',
  '#0F766E',
  '#0284C7',
  '#059669',
  '#0E7490',
  '#48605B',
];

interface CustomBarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: KeywordStat }>;
}

function CustomKeywordTooltip({ active, payload }: CustomBarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-[14px] card-ceramic px-3.5 py-2.5 text-[12px] leading-5">
      <p className="font-title font-bold text-ink">{item.keyword}</p>
      <p className="font-body text-ink-secondary">
        主题归属：{item.category} · 出现{' '}
        <span className="font-mono font-bold text-brand-deep tabular-nums">{item.count}</span> 次
      </p>
    </div>
  );
}

interface CustomTopicTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: { topic: string; count: number; sharePct: number } }>;
}

function CustomTopicTooltip({ active, payload }: CustomTopicTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-[14px] card-ceramic px-3.5 py-2 text-[12px] leading-5">
      <p className="font-title font-bold text-ink">{item.topic}</p>
      <p className="font-mono text-brand-deep font-semibold tabular-nums">
        {item.count} 次提及 · {item.sharePct}%
      </p>
    </div>
  );
}

export function MeetingKeywordInsights({ meeting }: MeetingKeywordInsightsProps) {
  const analysis = useMemo(() => analyzeMeetingKeywords(meeting, 8), [meeting]);
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [rightMode, setRightMode] = useState<'cloud' | 'topics'>('cloud');

  const activeStat = useMemo(
    () => analysis.keywords.find((k) => k.keyword === selectedKeyword) ?? null,
    [analysis.keywords, selectedKeyword]
  );

  const handleSelectKeyword = (keyword: string) => {
    setSelectedKeyword((prev) => (prev === keyword ? null : keyword));
  };

  if (analysis.keywords.length === 0) {
    return null;
  }

  const chartHeight = Math.max(220, analysis.keywords.length * 36);

  return (
    <section
      id="minutes-keyword-insights"
      aria-label="录音高频核心关键词与主题统计"
      className="w-full rounded-[26px] card-ceramic p-5 md:p-6 flex flex-col gap-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-hairline">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-[12px] bg-brand-soft text-brand-deep shrink-0">
            <AppIcon name="analytics" size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] leading-6 font-bold text-ink truncate">
              高频关键词与主题洞察
            </h2>
            <p className="font-body text-[12px] leading-4 text-ink-muted">
              共提取 {analysis.keywords.length} 个核心词 · {analysis.totalMentions} 次高频提及 · 点击词条查看语境
            </p>
          </div>
        </div>

        {/* Spring-sliding mode toggle for right panel (主题词云 / 主题分布) */}
        <div
          role="group"
          aria-label="切换词云或主题分布"
          className="relative rounded-[14px] surface-well p-1 grid grid-cols-2 w-full sm:w-[196px] shrink-0"
        >
          <span
            aria-hidden="true"
            className="spring-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[10px] bg-white border border-hairline shadow-[inset_0_1px_0_rgba(255,255,255,1),0_2px_6px_-2px_rgba(16,48,44,0.14)]"
            style={{
              transform: rightMode === 'cloud' ? 'translateX(0%)' : 'translateX(100%)',
            }}
          />
          <button
            id="insight-mode-cloud"
            type="button"
            aria-pressed={rightMode === 'cloud'}
            onClick={() => setRightMode('cloud')}
            className={`relative z-10 min-h-[34px] py-1 px-2.5 rounded-[10px] font-label text-[12px] leading-4 font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              rightMode === 'cloud' ? 'text-brand-deep' : 'text-ink-muted hover:text-ink'
            }`}
          >
            主题词云
          </button>
          <button
            id="insight-mode-topics"
            type="button"
            aria-pressed={rightMode === 'topics'}
            onClick={() => setRightMode('topics')}
            className={`relative z-10 min-h-[34px] py-1 px-2.5 rounded-[10px] font-label text-[12px] leading-4 font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              rightMode === 'topics' ? 'text-brand-deep' : 'text-ink-muted hover:text-ink'
            }`}
          >
            主题占比
          </button>
        </div>
      </div>

      {/* Main 2-column analytics grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Recharts Horizontal Bar Chart */}
        <div className="lg:col-span-7 rounded-[20px] surface-well p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="font-label text-[12px] leading-4 font-semibold text-ink-secondary">
              核心词出现频次分布
            </span>
            <span className="font-mono text-[11px] leading-4 text-ink-muted tabular-nums">
              TOP {analysis.keywords.length}
            </span>
          </div>

          <div
            data-testid="recharts-keyword-bar"
            className="w-full"
            style={{ height: `${chartHeight}px` }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analysis.keywords}
                layout="vertical"
                margin={{ top: 6, right: 36, left: 4, bottom: 4 }}
                barCategoryGap={8}
              >
                <CartesianGrid
                  horizontal={false}
                  strokeDasharray="3 3"
                  stroke="rgba(16, 35, 32, 0.08)"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  hide
                  domain={[0, 'dataMax + 1']}
                />
                <YAxis
                  type="category"
                  dataKey="keyword"
                  width={78}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: '#102320',
                    fontSize: 12.5,
                    fontWeight: 600,
                    fontFamily: '"Noto Sans SC", sans-serif',
                  }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(13, 148, 136, 0.06)', radius: 8 }}
                  content={<CustomKeywordTooltip />}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 8, 8, 0]}
                  barSize={18}
                  isAnimationActive={false}
                  onClick={(_barData, index) => {
                    const item = typeof index === 'number' ? analysis.keywords[index] : undefined;
                    if (item) handleSelectKeyword(item.keyword);
                  }}
                >
                  {analysis.keywords.map((entry, idx) => {
                    const isSelected = selectedKeyword === entry.keyword;
                    const dimmed = selectedKeyword !== null && !isSelected;
                    return (
                      <Cell
                        key={entry.keyword}
                        cursor="pointer"
                        fill={isSelected ? '#0B5D56' : BAR_COLORS[idx % BAR_COLORS.length]}
                        fillOpacity={dimmed ? 0.35 : 0.92}
                      />
                    );
                  })}
                  <LabelList
                    dataKey="count"
                    position="right"
                    formatter={(val) => `${val}次`}
                    style={{
                      fill: '#48605B',
                      fontSize: 12,
                      fontWeight: 600,
                      fontFamily: '"JetBrains Mono", monospace',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Interactive Weighted Topic Cloud OR Recharts Donut Chart */}
        <div className="lg:col-span-5 rounded-[20px] surface-well p-4 flex flex-col justify-between gap-3">
          {rightMode === 'cloud' ? (
            <>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="font-label text-[12px] leading-4 font-semibold text-ink-secondary">
                  加权主题词云
                </span>
                <span className="font-body text-[11px] leading-4 text-ink-muted">
                  字号反映讨论热度
                </span>
              </div>

              <div
                id="keyword-word-cloud"
                className="flex-1 flex flex-wrap items-center justify-center content-center gap-x-4 gap-y-3 py-4 px-2 min-h-[190px]"
              >
                {analysis.keywords.map((item, idx) => {
                  const isSelected = selectedKeyword === item.keyword;
                  const fontSizePx = Math.round(13 + (item.weight / 100) * 11);
                  const toneClass = isSelected
                    ? 'text-white bg-brand shadow-[0_4px_12px_-2px_rgba(13,148,136,0.4)]'
                    : idx === 0
                      ? 'text-brand-deep hover:bg-white/80'
                      : idx <= 2
                        ? 'text-voice-ink hover:bg-white/80'
                        : 'text-ink-secondary hover:bg-white/80 hover:text-ink';

                  return (
                    <button
                      key={item.keyword}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectKeyword(item.keyword)}
                      style={{ fontSize: `${fontSizePx}px` }}
                      className={`px-2.5 py-1 rounded-[10px] font-headline font-bold leading-tight transition-all duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${toneClass}`}
                    >
                      {item.keyword}
                      <sup
                        className={`ml-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                          isSelected ? 'text-white/90' : 'text-ink-muted'
                        }`}
                      >
                        {item.count}
                      </sup>
                    </button>
                  );
                })}
              </div>

              {/* Quiet inline topic summary strip (zero-pill metadata) */}
              <div className="pt-2.5 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-[11.5px] leading-4 text-ink-muted px-1">
                <span>
                  主焦点：
                  <strong className="font-semibold text-ink">
                    {analysis.topics[0]?.topic ?? '综合讨论'}
                  </strong>
                </span>
                <span className="font-mono tabular-nums">
                  占比 {analysis.topics[0]?.sharePct ?? 0}%
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="font-label text-[12px] leading-4 font-semibold text-ink-secondary">
                  会议主题维度分布
                </span>
                <span className="font-mono text-[11px] leading-4 text-ink-muted tabular-nums">
                  {analysis.topics.length} 个主题
                </span>
              </div>

              <div
                data-testid="recharts-topic-donut"
                className="relative w-full h-[180px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analysis.topics}
                      dataKey="count"
                      nameKey="topic"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {analysis.topics.map((entry) => (
                        <Cell key={entry.topic} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTopicTooltip />} />
                  </PieChart>
                </ResponsiveContainer>

                {/* Center tabular readout */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-[20px] leading-6 font-bold text-ink tabular-nums">
                    {analysis.totalMentions}
                  </span>
                  <span className="font-body text-[11px] leading-4 text-ink-muted">
                    次提及
                  </span>
                </div>
              </div>

              {/* Clean typographic legend */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-hairline px-1">
                {analysis.topics.map((t) => (
                  <div
                    key={t.topic}
                    className="flex items-center justify-between gap-2 text-[12px] leading-4"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: t.color }}
                        aria-hidden="true"
                      />
                      <span className="font-body text-ink truncate">{t.topic}</span>
                    </span>
                    <span className="font-mono text-ink-secondary tabular-nums shrink-0">
                      {t.count}次 · {t.sharePct}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Selected Keyword Context Panel */}
      {activeStat && (
        <div
          id="keyword-context-panel"
          className="animate-view-enter rounded-[18px] surface-well p-4 flex flex-col gap-2.5 border-brand/20"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] leading-5">
              <span className="font-title font-bold text-brand-deep">
                「{activeStat.keyword}」命中语境
              </span>
              <span className="text-ink-muted font-body text-[12px]">
                {activeStat.category} · 出现 {activeStat.count} 次
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedKeyword(null)}
              aria-label="收起语境详情"
              className="font-label text-[12px] text-ink-muted hover:text-ink cursor-pointer px-2 py-1 rounded-[8px] transition-colors"
            >
              收起
            </button>
          </div>
          <ul className="flex flex-col gap-1.5">
            {activeStat.snippets.map((snippet, i) => (
              <li
                key={i}
                className="font-body text-[13px] leading-5 text-ink bg-white/85 rounded-[12px] px-3 py-2 border border-hairline"
              >
                {snippet}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
