import test from 'node:test';
import assert from 'node:assert/strict';
import { formatHhMmSs, formatMmSs } from './formatTime';
import { buildMeetingFromSession } from '../data/initialMeetings';

test('formatMmSs formats seconds accurately and clamps negatives', () => {
  assert.equal(formatMmSs(0), '00:00');
  assert.equal(formatMmSs(65), '01:05');
  assert.equal(formatMmSs(666), '11:06');
  assert.equal(formatMmSs(-10), '00:00');
});

test('formatHhMmSs formats hours, minutes, and seconds', () => {
  assert.equal(formatHhMmSs(0), '00:00:00');
  assert.equal(formatHhMmSs(3661), '01:01:01');
  assert.equal(formatHhMmSs(202), '00:03:22');
});

test('buildMeetingFromSession builds valid meeting from empty and populated transcripts', () => {
  const fallbackMeeting = buildMeetingFromSession({
    voiceDurationSec: 12,
    silenceSkippedSec: 7,
    liveTranscript: [],
  });
  assert.equal(fallbackMeeting.voiceDurationSec, 12);
  assert.equal(fallbackMeeting.silenceSkippedSec, 7);
  assert.ok(fallbackMeeting.conclusions.length >= 3);
  assert.ok(fallbackMeeting.todos.length >= 2);
  assert.ok(fallbackMeeting.transcript.some((e) => e.type === 'silence-gap'));

  const liveMeeting = buildMeetingFromSession({
    scene: 'pocket',
    voiceDurationSec: 42,
    silenceSkippedSec: 10,
    liveTranscript: [
      { id: 's1', type: 'speech', speaker: '对方', timestamp: '00:04', text: '合作细节明天确认后签字。' },
    ],
  });
  assert.equal(liveMeeting.scene, 'pocket');
  assert.ok(liveMeeting.title.startsWith('口袋谈话记录'));
  assert.equal(liveMeeting.summaryPreview, '合作细节明天确认后签字。');
  assert.equal(liveMeeting.transcript.length, 1);
});
