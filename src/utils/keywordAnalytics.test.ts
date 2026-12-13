import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_MEETINGS, buildMeetingFromSession } from '../data/initialMeetings';
import { analyzeMeetingKeywords } from './keywordAnalytics';

test('analyzeMeetingKeywords extracts ranked core keywords for pocket conversation and Q4 meeting', () => {
  const pocketTalk = INITIAL_MEETINGS.find((m) => m.id === 'talk-pocket-lease');
  assert.ok(pocketTalk);
  const pocketAnalysis = analyzeMeetingKeywords(pocketTalk);
  assert.ok(pocketAnalysis.keywords.length >= 3);
  const pocketTerms = pocketAnalysis.keywords.map((k) => k.keyword);
  assert.ok(
    pocketTerms.includes('合同协议') ||
      pocketTerms.includes('结算尾款') ||
      pocketTerms.includes('交付验收') ||
      pocketTerms.includes('口袋降噪')
  );

  const q4Meeting = INITIAL_MEETINGS.find((m) => m.id === 'meeting-q4-voice');
  assert.ok(q4Meeting);
  const analysis = analyzeMeetingKeywords(q4Meeting);
  assert.ok(analysis.keywords.length >= 4);
  assert.ok(analysis.keywords.length <= 8);
  assert.ok(analysis.totalMentions > 0);
  assert.ok(analysis.topics.length >= 2);

  // Ensure descending frequency order
  for (let i = 1; i < analysis.keywords.length; i += 1) {
    assert.ok(analysis.keywords[i - 1].count >= analysis.keywords[i].count);
  }

  // Domain keywords should appear with matching context snippets
  const terms = analysis.keywords.map((k) => k.keyword);
  assert.ok(terms.includes('人声检测') || terms.includes('静音暂停') || terms.includes('环形缓冲'));
  assert.ok(analysis.keywords[0].snippets.length > 0);
});

test('analyzeMeetingKeywords adapts accurately to casual client record and freshly recorded pocket sessions', () => {
  const clientRecord = INITIAL_MEETINGS.find((m) => m.id === 'meeting-east-client');
  assert.ok(clientRecord);
  const clientAnalysis = analyzeMeetingKeywords(clientRecord);
  const clientTerms = clientAnalysis.keywords.map((k) => k.keyword);
  assert.ok(clientTerms.includes('离线场景') || clientTerms.includes('音频导出') || clientTerms.includes('分享卡片'));

  const freshMeeting = buildMeetingFromSession({
    scene: 'pocket',
    voiceDurationSec: 25,
    silenceSkippedSec: 9,
    liveTranscript: [],
  });
  const freshAnalysis = analyzeMeetingKeywords(freshMeeting);
  assert.ok(freshAnalysis.keywords.length > 0);
  assert.ok(freshAnalysis.topics.every((t) => Number.isFinite(t.sharePct)));
});

test('analyzeMeetingKeywords handles empty meeting safely', () => {
  const empty = analyzeMeetingKeywords({
    id: 'empty',
    scene: 'pocket',
    title: '',
    dateLabel: '',
    voiceDurationSec: 0,
    silenceSkippedSec: 0,
    summaryPreview: '',
    conclusions: [],
    todos: [],
    transcript: [],
  });
  assert.deepEqual(empty, { keywords: [], topics: [], totalMentions: 0 });
});
