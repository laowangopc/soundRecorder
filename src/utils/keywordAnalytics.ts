import { Meeting } from '../types';

export interface KeywordStat {
  keyword: string;
  count: number;
  weight: number; // normalized 1..100
  category: string;
  snippets: string[];
}

export interface TopicStat {
  topic: string;
  count: number;
  sharePct: number;
  color: string;
}

export interface MeetingKeywordAnalysis {
  keywords: KeywordStat[];
  topics: TopicStat[];
  totalMentions: number;
}

interface LexiconEntry {
  term: string;
  category: string;
  aliases?: string[];
}

const DOMAIN_LEXICON: LexiconEntry[] = [
  { term: '人声检测', category: '声学算法', aliases: ['人声', '有效人声', '清晰收录'] },
  { term: '静音暂停', category: '声学算法', aliases: ['自动暂停', '跳过静音', '无人声', '静音'] },
  { term: '环形缓冲', category: '声学算法', aliases: ['防漏字缓冲', '缓冲', '0.8秒', '0.8 秒'] },
  { term: '口袋降噪', category: '声学算法', aliases: ['放口袋', '口袋', '防摩擦滤波', '摩擦噪声', '隔衣'] },
  { term: '会议纪要', category: '智能纪要', aliases: ['纪要', '转写纪要', '核心结论', '书面纪要'] },
  { term: '原声转写', category: '智能纪要', aliases: ['实时转写', '转写'] },
  { term: '语音方案', category: '产品规划', aliases: ['Q4', '二期'] },
  { term: '后台保活', category: '端侧工程', aliases: ['常驻保活', '保活', '熄屏'] },
  { term: '安卓端', category: '端侧工程', aliases: ['安卓'] },
  { term: '接口联调', category: '交付协作', aliases: ['联调', '周三下午'] },
  { term: '离线场景', category: '场景需求', aliases: ['离线会议室', '离线', '无外网', '现场沟通'] },
  { term: '音频导出', category: '产品规划', aliases: ['导出格式', '导出', 'M4A', 'Markdown', 'PDF'] },
  { term: '分享卡片', category: '交付协作', aliases: ['分享纪要', '分享模板', '一键分享', '分享'] },
  { term: '客户需求', category: '场景需求', aliases: ['华东区', '政企客户', '客户'] },
  { term: '容忍时长', category: '声学算法', aliases: ['阈值', '5 秒', '5秒'] },
  { term: '待办事项', category: '交付协作', aliases: ['待办清单', '行动项', '待办'] },
  { term: '环境音', category: '声学算法', aliases: ['空白', '杂音', '过滤', '停顿'] },
  { term: '边界测试', category: '端侧工程', aliases: ['测试用例', '实测', '归档'] },
  { term: '发言人', category: '智能纪要', aliases: ['说话', '开口', '首字'] },
  { term: '结算尾款', category: '合作约定', aliases: ['预付', '预付款', '尾款', '结算', '预算', '分成', '报价'] },
  { term: '合同协议', category: '合作约定', aliases: ['合同草案', '合作协议', '合同', '条款', '开票', '押金'] },
  { term: '交付验收', category: '交付协作', aliases: ['交付范围', '验收标准', '验收', '交付', '排期', '里程碑'] },
];

const TOPIC_COLORS: Record<string, string> = {
  声学算法: '#0D9488',
  智能纪要: '#10B981',
  端侧工程: '#0284C7',
  交付协作: '#14B8A6',
  产品规划: '#0F766E',
  场景需求: '#E05A47',
  合作约定: '#059669',
  会议要点: '#48605B',
};

const STOPWORDS = new Set([
  '我们', '你们', '他们', '已经', '可以', '进行', '这个', '那个', '本次', '采用',
  '完成', '以及', '相关', '需要', '支持', '确保', '避免', '只有', '时候', '开始',
  '结束', '中间', '自动', '手动', '触发', '保留', '确定', '梳理', '希望', '今天',
  '昨天', '收到', '加上', '另外', '目前', '主要', '内容', '方式', '问题', '一个',
  '没有', '还是', '如果', '因为', '所以', '通过', '对于', '关于', '所有', '大家',
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectSentences(meeting: Meeting): string[] {
  const sentences: string[] = [];
  if (meeting.title.trim()) sentences.push(meeting.title.trim());
  if (meeting.summaryPreview.trim()) sentences.push(meeting.summaryPreview.trim());
  for (const c of meeting.conclusions) {
    if (c.trim()) sentences.push(c.trim());
  }
  for (const t of meeting.todos) {
    if (t.text.trim()) sentences.push(t.text.trim());
  }
  for (const entry of meeting.transcript) {
    if (entry.type === 'speech' && entry.text.trim()) {
      sentences.push(`${entry.speaker ? `${entry.speaker}：` : ''}${entry.text.trim()}`);
    }
  }
  return sentences;
}

function countOccurrences(text: string, pattern: string): number {
  const regex = new RegExp(escapeRegExp(pattern), 'gi');
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

export function analyzeMeetingKeywords(meeting: Meeting, maxKeywords = 8): MeetingKeywordAnalysis {
  const sentences = collectSentences(meeting);
  if (sentences.length === 0) {
    return { keywords: [], topics: [], totalMentions: 0 };
  }

  const fullText = sentences.join('\n');
  const keywordMap = new Map<
    string,
    { keyword: string; count: number; category: string; snippets: string[] }
  >();

  // 1. Score domain lexicon terms and their aliases (counting non-overlapping priority matches)
  for (const entry of DOMAIN_LEXICON) {
    const patterns = [entry.term, ...(entry.aliases ?? [])];
    const matchedSnippets: string[] = [];
    let totalCount = 0;

    for (const sentence of sentences) {
      let sentenceHits = 0;
      let masked = sentence;
      // Sort longest pattern first so '有效人声' isn't double-counted with '人声'
      const sortedPatterns = [...patterns].sort((a, b) => b.length - a.length);
      for (const pat of sortedPatterns) {
        const hits = countOccurrences(masked, pat);
        if (hits > 0) {
          sentenceHits += hits;
          masked = masked.replace(new RegExp(escapeRegExp(pat), 'gi'), ' ');
        }
      }
      if (sentenceHits > 0) {
        totalCount += sentenceHits;
        if (matchedSnippets.length < 3 && !matchedSnippets.includes(sentence)) {
          matchedSnippets.push(sentence);
        }
      }
    }

    if (totalCount > 0) {
      keywordMap.set(entry.term, {
        keyword: entry.term,
        count: totalCount,
        category: entry.category,
        snippets: matchedSnippets,
      });
    }
  }

  // 2. Supplement with dynamic 2-3 char Chinese tokens / English words if fewer than maxKeywords
  if (keywordMap.size < maxKeywords) {
    const fallbackCounts = new Map<string, number>();
    const zhChunks = fullText.match(/[\u4e00-\u9fa5]{2,}/g) ?? [];
    for (const chunk of zhChunks) {
      for (let len = 2; len <= Math.min(3, chunk.length); len += 1) {
        for (let i = 0; i <= chunk.length - len; i += 1) {
          const gram = chunk.slice(i, i + len);
          if (STOPWORDS.has(gram) || keywordMap.has(gram)) continue;
          fallbackCounts.set(gram, (fallbackCounts.get(gram) ?? 0) + 1);
        }
      }
    }

    const sortedFallbacks = Array.from(fallbackCounts.entries())
      .filter(([, cnt]) => cnt >= 2)
      .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);

    for (const [term, cnt] of sortedFallbacks) {
      if (keywordMap.size >= maxKeywords) break;
      const overlapsExisting = Array.from(keywordMap.keys()).some(
        (existing) => existing.includes(term) || term.includes(existing)
      );
      if (overlapsExisting) continue;
      const snippets = sentences.filter((s) => s.includes(term)).slice(0, 3);
      keywordMap.set(term, {
        keyword: term,
        count: cnt,
        category: '会议要点',
        snippets,
      });
    }
  }

  const sorted = Array.from(keywordMap.values())
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword, 'zh-CN'))
    .slice(0, maxKeywords);

  const maxCount = sorted[0]?.count ?? 1;
  const keywords: KeywordStat[] = sorted.map((item) => ({
    ...item,
    weight: Math.max(25, Math.round((item.count / maxCount) * 100)),
  }));

  const totalMentions = keywords.reduce((sum, k) => sum + k.count, 0);

  // Aggregate topic distribution
  const topicTotals = new Map<string, number>();
  for (const kw of keywords) {
    topicTotals.set(kw.category, (topicTotals.get(kw.category) ?? 0) + kw.count);
  }

  const topics: TopicStat[] = Array.from(topicTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([topic, count]) => ({
      topic,
      count,
      sharePct: totalMentions > 0 ? Math.round((count / totalMentions) * 100) : 0,
      color: TOPIC_COLORS[topic] ?? '#0D9488',
    }));

  return {
    keywords,
    topics,
    totalMentions,
  };
}
