import { SCENE_PRESETS } from '../data/initialMeetings';
import { Meeting } from '../types';
import { formatMmSs } from './formatTime';

export function sanitizeExportFilename(title: string, ext: 'md' | 'pdf'): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s*·\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const base = cleaned.length > 0 ? cleaned : '会议纪要';
  return `${base}.${ext}`;
}

export function buildMeetingMarkdown(meeting: Meeting): string {
  const completedTodos = meeting.todos.filter((t) => t.done).length;
  const sceneLabel = SCENE_PRESETS[meeting.scene]?.label ?? '智能录音';
  const lines: string[] = [
    `# ${meeting.title}`,
    '',
    `> **录音场景**：${sceneLabel} ｜ **记录时间**：${meeting.dateLabel}  `,
    `> **有效人声**：${formatMmSs(meeting.voiceDurationSec)} ｜ **已跳过静音**：${formatMmSs(meeting.silenceSkippedSec)}  `,
    `> **待办进度**：${completedTodos}/${meeting.todos.length} 已完成`,
    '',
    '## 核心要点',
    '',
    ...meeting.conclusions.map((item, idx) => `${idx + 1}. ${item}`),
    '',
    '## 待办事项',
    '',
    ...meeting.todos.map((todo) => `- [${todo.done ? 'x' : ' '}] ${todo.text}`),
    '',
    '## 原声转写',
    '',
  ];

  for (const entry of meeting.transcript) {
    if (entry.type === 'silence-gap') {
      lines.push(`*—— ${entry.text} ——*`, '');
    } else {
      const ts = entry.timestamp ? ` \`${entry.timestamp}\`` : '';
      lines.push(`**${entry.speaker ?? '发言人'}**${ts}：${entry.text}`, '');
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}

export interface PdfJpegPage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

/**
 * Assemble one or more JPEG-encoded pages into a standards-compliant PDF 1.4 binary.
 * Uses native /DCTDecode image XObjects on A4 (595.28 x 841.89 pt) pages with exact xref offsets.
 */
export function buildPdfFromJpegPages(pages: PdfJpegPage[]): Uint8Array<ArrayBuffer> {
  if (pages.length === 0) {
    throw new Error('At least one page is required to build a PDF');
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteOffset += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(encoder.encode(str));

  // Header + binary comment marker
  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Object allocation:
  // 1: Catalog
  // 2: Pages
  // For page i (0-based):
  //   pageObj = 3 + i * 3
  //   imgObj  = 4 + i * 3
  //   cntObj  = 5 + i * 3
  const totalObjects = 2 + pages.length * 3;
  const offsets: number[] = new Array(totalObjects + 1).fill(0);

  const startObj = (id: number) => {
    offsets[id] = byteOffset;
    pushStr(`${id} 0 obj\n`);
  };

  // 1. Catalog
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2. Pages
  const kidsRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  startObj(2);
  pushStr(`<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${pages.length} >>\nendobj\n`);

  const pageWidthPt = 595.28;
  const pageHeightPt = 841.89;

  pages.forEach((page, i) => {
    const pageObjId = 3 + i * 3;
    const imgObjId = 4 + i * 3;
    const contentObjId = 5 + i * 3;

    // Page object
    startObj(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] ` +
        `/Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    // Image XObject (DCTDecode / JPEG)
    startObj(imgObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // Content stream drawing image full-bleed onto A4 page
    const contentStream = `q\n${pageWidthPt.toFixed(2)} 0 0 ${pageHeightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    startObj(contentObjId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');
  });

  // Cross-reference table
  const xrefStart = byteOffset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id += 1) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  const result = new Uint8Array(new ArrayBuffer(byteOffset));
  let pos = 0;
  for (const chunk of chunks) {
    result.set(chunk, pos);
    pos += chunk.length;
  }
  return result;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadMeetingMarkdown(meeting: Meeting): string {
  const markdown = buildMeetingMarkdown(meeting);
  const filename = sanitizeExportFilename(meeting.title, 'md');
  const blob = new Blob(['\uFEFF', markdown], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Render the meeting minutes onto crisp high-DPI A4 canvases using the browser's
 * native Chinese fonts (Noto Sans SC + JetBrains Mono), paginate cleanly, and download as a real .pdf file.
 */
export async function downloadMeetingPdf(meeting: Meeting): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 88;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const BOTTOM_LIMIT = PAGE_H - 96;

  const SANS = '"Noto Sans SC", "Plus Jakarta Sans", "PingFang SC", "Microsoft YaHei", sans-serif';
  const MONO = '"JetBrains Mono", ui-monospace, monospace';

  const pages: HTMLCanvasElement[] = [];

  const createPage = (pageNum: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // Clean fresh porcelain white page background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle top teal bar accent
    const grad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
    grad.addColorStop(0, '#0D9488');
    grad.addColorStop(1, '#10B981');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PAGE_W, 10);

    // Footer
    ctx.fillStyle = '#708883';
    ctx.font = `500 20px ${SANS}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('声记 · 智能静音会议录音', MARGIN_X, PAGE_H - 42);
    const pageLabel = `第 ${pageNum} 页`;
    const labelW = ctx.measureText(pageLabel).width;
    ctx.fillText(pageLabel, PAGE_W - MARGIN_X - labelW, PAGE_H - 42);

    pages.push(canvas);
    return { canvas, ctx };
  };

  let pageNumber = 1;
  let { ctx } = createPage(pageNumber);
  let y = 84;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > BOTTOM_LIMIT) {
      pageNumber += 1;
      const next = createPage(pageNumber);
      ctx = next.ctx;
      y = 84;
    }
  };

  // Title block
  const sceneLabel = SCENE_PRESETS[meeting.scene]?.label ?? '智能录音';
  ctx.fillStyle = '#0D9488';
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText(`声记 · ${sceneLabel}整理报告`, MARGIN_X, y);
  y += 46;

  ctx.fillStyle = '#102320';
  ctx.font = `700 40px ${SANS}`;
  const titleLines = wrapCanvasText(ctx, meeting.title, CONTENT_W);
  for (const line of titleLines) {
    ctx.fillText(line, MARGIN_X, y);
    y += 54;
  }
  y += 10;

  // Metadata summary card
  const completedCount = meeting.todos.filter((t) => t.done).length;
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 86, 18);
  ctx.fillStyle = '#F2F7F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 35, 32, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const metaCols = [
    { label: '会议时间', value: meeting.dateLabel },
    { label: '有效人声', value: formatMmSs(meeting.voiceDurationSec) },
    { label: '已跳过静音', value: formatMmSs(meeting.silenceSkippedSec) },
    { label: '待办完成', value: `${completedCount}/${meeting.todos.length}` },
  ];
  const colW = CONTENT_W / metaCols.length;
  metaCols.forEach((col, idx) => {
    const cx = MARGIN_X + idx * colW + 24;
    ctx.fillStyle = '#708883';
    ctx.font = `500 18px ${SANS}`;
    ctx.fillText(col.label, cx, y + 32);
    ctx.fillStyle = idx === 2 ? '#0F766E' : '#102320';
    ctx.font = `700 24px ${idx === 0 ? SANS : MONO}`;
    ctx.fillText(col.value, cx, y + 66);
  });
  y += 126;

  const drawSectionHeading = (title: string) => {
    ensureSpace(64);
    ctx.fillStyle = '#102320';
    ctx.font = `700 28px ${SANS}`;
    ctx.fillText(title, MARGIN_X, y);
    y += 16;
    ctx.fillStyle = 'rgba(16, 35, 32, 0.08)';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 2);
    y += 34;
  };

  // Section 1: 核心结论
  drawSectionHeading('核心结论');
  ctx.font = `400 24px ${SANS}`;
  meeting.conclusions.forEach((item, idx) => {
    const wrapped = wrapCanvasText(ctx, item, CONTENT_W - 56);
    const blockH = wrapped.length * 36 + 16;
    ensureSpace(blockH);

    // Number chip
    drawRoundedRect(ctx, MARGIN_X, y - 24, 36, 32, 8);
    ctx.fillStyle = '#E6F7F5';
    ctx.fill();
    ctx.fillStyle = '#0B5D56';
    ctx.font = `700 18px ${MONO}`;
    ctx.fillText(String(idx + 1).padStart(2, '0'), MARGIN_X + 7, y - 2);

    ctx.fillStyle = '#102320';
    ctx.font = `400 24px ${SANS}`;
    wrapped.forEach((line, lineIdx) => {
      ctx.fillText(line, MARGIN_X + 52, y + lineIdx * 36);
    });
    y += blockH;
  });

  y += 22;

  // Section 2: 待办事项
  drawSectionHeading('待办事项');
  meeting.todos.forEach((todo) => {
    ctx.font = `400 24px ${SANS}`;
    const wrapped = wrapCanvasText(ctx, todo.text, CONTENT_W - 76);
    const boxH = Math.max(58, wrapped.length * 34 + 28);
    ensureSpace(boxH + 14);

    drawRoundedRect(ctx, MARGIN_X, y - 28, CONTENT_W, boxH, 14);
    ctx.fillStyle = todo.done ? '#F7FAF9' : '#F2F7F5';
    ctx.fill();

    // Checkbox icon
    drawRoundedRect(ctx, MARGIN_X + 20, y - 10, 24, 24, 6);
    if (todo.done) {
      ctx.fillStyle = '#0D9488';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X + 25, y + 2);
      ctx.lineTo(MARGIN_X + 30, y + 8);
      ctx.lineTo(MARGIN_X + 39, y - 4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#708883';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = todo.done ? '#708883' : '#102320';
    ctx.font = `400 24px ${SANS}`;
    wrapped.forEach((line, lineIdx) => {
      ctx.fillText(line, MARGIN_X + 60, y + 10 + lineIdx * 34);
    });

    y += boxH + 14;
  });

  y += 24;

  // Section 3: 原声转写
  drawSectionHeading('原声转写');
  meeting.transcript.forEach((entry) => {
    if (entry.type === 'silence-gap') {
      ensureSpace(46);
      ctx.fillStyle = '#708883';
      ctx.font = `500 20px ${SANS}`;
      const label = `—— ${entry.text} ——`;
      const lw = ctx.measureText(label).width;
      ctx.fillText(label, MARGIN_X + (CONTENT_W - lw) / 2, y);
      y += 42;
      return;
    }

    ctx.font = `400 23px ${SANS}`;
    const wrapped = wrapCanvasText(ctx, entry.text, CONTENT_W - 44);
    const cardH = wrapped.length * 34 + 62;
    ensureSpace(cardH + 16);

    drawRoundedRect(ctx, MARGIN_X, y - 24, CONTENT_W, cardH, 16);
    ctx.fillStyle = '#F7FAF9';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 35, 32, 0.06)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0F766E';
    ctx.font = `700 21px ${SANS}`;
    ctx.fillText(entry.speaker ?? '发言人', MARGIN_X + 22, y + 8);

    if (entry.timestamp) {
      ctx.fillStyle = '#708883';
      ctx.font = `500 19px ${MONO}`;
      const tw = ctx.measureText(entry.timestamp).width;
      ctx.fillText(entry.timestamp, MARGIN_X + CONTENT_W - 22 - tw, y + 8);
    }

    ctx.fillStyle = '#102320';
    ctx.font = `400 23px ${SANS}`;
    wrapped.forEach((line, lineIdx) => {
      ctx.fillText(line, MARGIN_X + 22, y + 44 + lineIdx * 34);
    });

    y += cardH + 16;
  });

  const jpegPages: PdfJpegPage[] = pages.map((canvas) => ({
    jpegBytes: dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92)),
    widthPx: canvas.width,
    heightPx: canvas.height,
  }));

  const pdfBytes = buildPdfFromJpegPages(jpegPages);
  const filename = sanitizeExportFilename(meeting.title, 'pdf');
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  triggerBlobDownload(blob, filename);
  return filename;
}
