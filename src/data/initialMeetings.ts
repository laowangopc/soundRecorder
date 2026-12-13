import { Meeting, RecordingScene, ScenePreset, TranscriptEntry } from '../types';

export const SCENE_PRESETS: Record<RecordingScene, ScenePreset> = {
  pocket: {
    id: 'pocket',
    label: '口袋谈话',
    shortLabel: '口袋谈话',
    icon: 'checkroom',
    ctaLabel: '开始口袋谈话录音',
    heroTitle: '手机放口袋，清晰录下每句交谈',
    heroDesc: '针对隔衣拾音优化：自动滤除衣物摩擦低频闷响，开始后可直接息屏放入口袋后台持续收音。',
    acousticNote: '抗摩擦滤波 · 息屏后台收音',
    defaultThresholdSec: 5,
  },
  meeting: {
    id: 'meeting',
    label: '会议纪要',
    shortLabel: '会议',
    icon: 'groups',
    ctaLabel: '开始会议录音',
    heroTitle: '手动开始，只录有效人声',
    heroDesc: '无人声时自动暂停写入，检测到说话立即恢复，会议结束时一键提炼核心结论与待办。',
    acousticNote: '多人声分离 · 0.8s 环形缓冲',
    defaultThresholdSec: 5,
  },
  casual: {
    id: 'casual',
    label: '随手录音',
    shortLabel: '随手录',
    icon: 'record_voice_over',
    ctaLabel: '开始随手录音',
    heroTitle: '日常访谈与灵感，随时轻量收录',
    heroDesc: '适用于一对一沟通、客户拜访或随时口述备忘，自动跳过沉默间隙并整理要点。',
    acousticNote: '全向自然拾音 · 静音自动跳过',
    defaultThresholdSec: 8,
  },
};

export const SCENE_LIST: ScenePreset[] = [
  SCENE_PRESETS.pocket,
  SCENE_PRESETS.meeting,
  SCENE_PRESETS.casual,
];

export const INITIAL_MEETINGS: Meeting[] = [
  {
    id: 'talk-pocket-lease',
    scene: 'pocket',
    title: '线下谈话 · 合作分成与交付细节',
    dateLabel: '今天 18:20',
    voiceDurationSec: 495, // 08:15
    silenceSkippedSec: 158, // 02:38
    summaryPreview: '手机放口袋录下咖啡馆沟通内容：确认首期预付 40%、验收后结清尾款，周五前发合同草案。',
    conclusions: [
      '双方达成首期预付 40%、功能验收通过后 5 个工作日内结清尾款的结算节奏。',
      '交付范围包含核心录音模块与离线导出功能，不包含额外定制后台部署。',
      '口袋防摩擦滤波生效，现场背景人声与走路摩擦噪声已自动压制，人声辨识清晰。',
    ],
    todos: [
      {
        id: 'todo-p1',
        text: '周五中午 12 点前发送正式合作协议与排期表',
        done: false,
      },
      {
        id: 'todo-p2',
        text: '核对对方提供的开票抬头与验收里程碑清单',
        done: false,
      },
    ],
    transcript: [
      {
        id: 'tr-p1',
        type: 'speech',
        speaker: '对方',
        timestamp: '00:18',
        text: '我们这边预算没问题，主要是结算节点想先付 40% 预付款，验收没问题一周内结清尾款。',
      },
      {
        id: 'tr-p-gap-1',
        type: 'silence-gap',
        text: '已自动跳过点单与环境间隙',
      },
      {
        id: 'tr-p2',
        type: 'speech',
        speaker: '我',
        timestamp: '02:54',
        text: '这个节奏可以接受，交付范围我们以今天确认的清单为准，周五前我把合同草案发你确认。',
      },
      {
        id: 'tr-p3',
        type: 'speech',
        speaker: '对方',
        timestamp: '06:10',
        text: '好的，合同里把交付时间和验收标准写清楚，确认完我们下周一直接启动。',
      },
    ],
  },
  {
    id: 'meeting-q4-voice',
    scene: 'meeting',
    title: '产品周会 · Q4 语音方案',
    dateLabel: '今天 14:00',
    voiceDurationSec: 666, // 11:06
    silenceSkippedSec: 202, // 03:22
    summaryPreview: '确定 5 秒静音自动暂停与 0.8 秒防漏字缓冲方案，周三下午接口联调。',
    conclusions: [
      '仅手动触发开始与结束，中间由本地人声检测自动暂停和恢复。',
      '保留 0.8 秒开口前环形缓冲，避免每句话首字被截断。',
      '本次共节省无人声环境音写入，转写纪要更精炼。',
    ],
    todos: [
      {
        id: 'todo-1',
        text: '完成安卓端人声检测阈值与后台保活实测',
        done: false,
      },
      {
        id: 'todo-2',
        text: '周三下午推进二期纪要接口联调',
        done: false,
      },
      {
        id: 'todo-3',
        text: '补充 0.8 秒环形缓冲边界测试用例并归档',
        done: true,
      },
    ],
    transcript: [
      {
        id: 'tr-1',
        type: 'speech',
        speaker: '发言人 A',
        timestamp: '00:12',
        text: '安卓端采用本地实时人声检测，只有说话时才写入音频文件。',
      },
      {
        id: 'tr-gap-1',
        type: 'silence-gap',
        text: '已自动跳过无人声讨论间隙',
      },
      {
        id: 'tr-2',
        type: 'speech',
        speaker: '发言人 B',
        timestamp: '04:08',
        text: '收到，开口前 0.8 秒的环形缓冲也一并加上，确保不漏字。',
      },
      {
        id: 'tr-3',
        type: 'speech',
        speaker: '发言人 A',
        timestamp: '07:45',
        text: '默认静音容忍时长定在 5 秒，用户在录音页随时可以切换成 3 秒、8 秒或 12 秒。',
      },
    ],
  },
  {
    id: 'meeting-east-client',
    scene: 'casual',
    title: '客户拜访沟通 · 华东区需求',
    dateLabel: '昨天 16:30',
    voiceDurationSec: 1455, // 24:15
    silenceSkippedSec: 520, // 08:40
    summaryPreview: '梳理离线沟通场景的音频导出格式，客户希望支持一键导出 Markdown 与 PDF 纪要。',
    conclusions: [
      '华东区政企客户沟通现场网络受限，需优先保障本地离线录音与人声剪辑能力。',
      '导出格式需同时支持合并后的纯人声音频与结构化 Markdown、PDF 纪要文档。',
      '客户希望会后可快速分享带待办清单的整理记录至团队群聊。',
    ],
    todos: [
      {
        id: 'todo-c1',
        text: '输出离线纯人声片段合并导出技术方案',
        done: false,
      },
      {
        id: 'todo-c2',
        text: '下周二前与华东区交付团队确认纪要导出模板',
        done: false,
      },
    ],
    transcript: [
      {
        id: 'tr-c1',
        type: 'speech',
        speaker: '客户代表',
        timestamp: '01:05',
        text: '我们很多现场沟通都在无外网的环境里进行，手机随身录音必须能在本地稳定跑通。',
      },
      {
        id: 'tr-c-gap-1',
        type: 'silence-gap',
        text: '已自动跳过无人声间隙',
      },
      {
        id: 'tr-c2',
        type: 'speech',
        speaker: '产品经理',
        timestamp: '09:30',
        text: '明白，我们已经做了静音自动暂停，中间翻材料、走路停顿的空白都不会写入存储，结束后还能直接导出精简纪要。',
      },
    ],
  },
];

export const SIMULATED_LIVE_PHRASES_BY_SCENE: Record<
  RecordingScene,
  Array<{ speaker: string; text: string }>
> = {
  pocket: [
    {
      speaker: '对方',
      text: '这个事情我们当面敲定一下，下周二之前我把最终报价和明细发给你。',
    },
    {
      speaker: '我',
      text: '好，那时间节点就按刚才说的来，合同条款我今晚回去再核对一遍。',
    },
    {
      speaker: '对方',
      text: '没问题，另外押金和交付验收标准也一并写进补充说明里，避免后面有歧义。',
    },
    {
      speaker: '我',
      text: '明白，都记下来了，确认后我们微信同步一版书面纪要。',
    },
  ],
  meeting: [
    {
      speaker: '发言人 A',
      text: '先同步一下今天的会议议程，我们重点确认本地静音检测和纪要提炼的衔接细节。',
    },
    {
      speaker: '发言人 B',
      text: '实测下来，开启 0.8 秒开口前环形缓冲后，短句开头的首字保留非常完整。',
    },
    {
      speaker: '发言人 A',
      text: '另外在后台熄屏录制时，需要配合通知栏常驻保活和电池优化白名单，避免系统休眠。',
    },
    {
      speaker: '发言人 C',
      text: '会后纪要页建议把核心结论和待办事项拆开展示，原声转写里标出跳过的静音间隙。',
    },
  ],
  casual: [
    {
      speaker: '说话人 A',
      text: '刚才聊到的那个想法挺不错的，先把关键步骤和负责人顺一遍，免得回头忘了。',
    },
    {
      speaker: '说话人 B',
      text: '嗯，第一步先整理现有资料，第二步约个时间对齐细节，预计三天内能出初稿。',
    },
    {
      speaker: '说话人 A',
      text: '行，那我把重点记录下来，结束后直接导出成文档发给相关同事。',
    },
  ],
};

export function buildMeetingFromSession(params: {
  scene?: RecordingScene;
  voiceDurationSec: number;
  silenceSkippedSec: number;
  liveTranscript: TranscriptEntry[];
  audioUrl?: string;
}): Meeting {
  const scene: RecordingScene = params.scene ?? 'pocket';
  const preset = SCENE_PRESETS[scene];
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const speechLines = params.liveTranscript.filter((entry) => entry.type === 'speech');
  const hasRealSpeech = speechLines.length > 0;

  const fallbackPair = SIMULATED_LIVE_PHRASES_BY_SCENE[scene];
  const transcript: TranscriptEntry[] = hasRealSpeech
    ? params.liveTranscript
    : [
        {
          id: `tr-gen-1-${Date.now()}`,
          type: 'speech',
          speaker: fallbackPair[0].speaker,
          timestamp: '00:01',
          text: fallbackPair[0].text,
        },
        ...(params.silenceSkippedSec > 0
          ? [
              {
                id: `tr-gen-gap-${Date.now()}`,
                type: 'silence-gap' as const,
                text: '已自动跳过无人声停顿间隙',
              },
            ]
          : []),
        {
          id: `tr-gen-2-${Date.now()}`,
          type: 'speech',
          speaker: fallbackPair[1].speaker,
          timestamp: '00:08',
          text: fallbackPair[1].text,
        },
      ];

  const firstSpeech =
    speechLines[0]?.text ??
    (scene === 'pocket'
      ? '口袋随身模式已完成隔衣抗摩擦降噪，仅保留清晰对话人声并整理关键约定。'
      : '本次录音仅保留有效人声片段，自动跳过静音空白并提炼核心要点与待办。');

  const titlePrefix =
    scene === 'pocket' ? '口袋谈话记录' : scene === 'casual' ? '随手录音整理' : '新会议纪要';

  return {
    id: `meeting-${Date.now()}`,
    scene,
    title: `${titlePrefix} · ${hh}:${mm}`,
    dateLabel: `今天 ${hh}:${mm}`,
    voiceDurationSec: Math.max(1, params.voiceDurationSec),
    silenceSkippedSec: params.silenceSkippedSec,
    summaryPreview: firstSpeech.length > 48 ? `${firstSpeech.slice(0, 48)}…` : firstSpeech,
    conclusions: [
      `本次采用「${preset.label}」模式，录制有效人声 ${Math.max(1, params.voiceDurationSec)} 秒，自动跳过静音 ${params.silenceSkippedSec} 秒。`,
      scene === 'pocket'
        ? '已开启口袋防摩擦低频滤波与 0.8 秒环形缓冲，确保隔衣交谈首字无截断。'
        : '系统已保留每次开口前 0.8 秒环形缓冲，确保每句话首字无截断。',
      speechLines[0]?.text
        ? `核心记录内容：${speechLines[0].text}`
        : '所有有效对话已按说话顺序整理至原声转写面板，支持倍速回放复盘。',
    ],
    todos: [
      {
        id: `todo-new-1-${Date.now()}`,
        text:
          scene === 'pocket'
            ? '复核本次谈话关键约定与时间节点并确认落实'
            : '核对本次转写文本并确认行动项负责人',
        done: false,
      },
      {
        id: `todo-new-2-${Date.now()}`,
        text: '导出 Markdown 或 PDF 纪要归档备份',
        done: false,
      },
    ],
    transcript,
    audioUrl: params.audioUrl,
  };
}
