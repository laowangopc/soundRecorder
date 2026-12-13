import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_MEETINGS } from '../data/initialMeetings';
import {
  buildMeetingMarkdown,
  buildPdfFromJpegPages,
  sanitizeExportFilename,
} from './exportMinutes';

test('sanitizeExportFilename strips invalid chars and normalizes dots/spaces', () => {
  assert.equal(sanitizeExportFilename('产品周会 · Q4 语音方案', 'md'), '产品周会-Q4-语音方案.md');
  assert.equal(sanitizeExportFilename('客户/需求:对齐?', 'pdf'), '客户需求对齐.pdf');
  assert.equal(sanitizeExportFilename('   ', 'pdf'), '会议纪要.pdf');
});

test('buildMeetingMarkdown formats scene, conclusions, todo states, and transcript', () => {
  const pocketTalk = INITIAL_MEETINGS.find((m) => m.id === 'talk-pocket-lease');
  assert.ok(pocketTalk);
  const pocketMd = buildMeetingMarkdown(pocketTalk);
  assert.ok(pocketMd.startsWith('# 线下谈话 · 合作分成与交付细节\n'));
  assert.ok(pocketMd.includes('录音场景**：口袋谈话'));
  assert.ok(pocketMd.includes('## 核心要点'));

  const q4Meeting = INITIAL_MEETINGS.find((m) => m.id === 'meeting-q4-voice');
  assert.ok(q4Meeting);
  const md = buildMeetingMarkdown(q4Meeting);
  assert.ok(md.startsWith('# 产品周会 · Q4 语音方案\n'));
  assert.ok(md.includes('录音场景**：会议纪要'));
  assert.ok(md.includes('有效人声**：11:06'));
  assert.ok(md.includes('已跳过静音**：03:22'));
  assert.ok(md.includes('## 核心要点'));
  assert.ok(md.includes('1. 仅手动触发开始与结束'));
  assert.ok(md.includes('## 待办事项'));
  assert.ok(md.includes('- [ ] 完成安卓端人声检测阈值与后台保活实测'));
  assert.ok(md.includes('- [x] 补充 0.8 秒环形缓冲边界测试用例并归档'));
  assert.ok(md.includes('## 原声转写'));
  assert.ok(md.includes('*—— 已自动跳过无人声讨论间隙 ——*'));
});

test('buildPdfFromJpegPages emits a valid multi-page PDF 1.4 binary structure', () => {
  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf = buildPdfFromJpegPages([
    { jpegBytes: dummyJpeg, widthPx: 1240, heightPx: 1754 },
    { jpegBytes: dummyJpeg, widthPx: 1240, heightPx: 1754 },
  ]);

  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Type /Catalog /Pages 2 0 R'));
  assert.ok(text.includes('/Count 2'));
  assert.ok(text.includes('/Subtype /Image /Width 1240 /Height 1754'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('xref\n0 9\n'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});
