import React, { useState } from 'react';
import { Bot, Search, Copy, Check } from 'lucide-react';

interface ModelInfo {
  id: string;
  name: string;
  category: 'core' | 'live' | 'media' | 'special';
  contextWindow?: number;
  availability: 'default' | 'connection-test' | 'manual';
  features: { zh: string[]; en: string[] };
  description: string;
  descriptionEn?: string;
}

interface ModelBadgeListProps {
  locale?: string;
}

const MODELS: ModelInfo[] = [
  {
    id: 'gemini-omni-1.2-flash',
    name: 'Gemini Omni 1.2 Flash',
    category: 'media',
    availability: 'default',
    features: { zh: ['视频生成', '视频编辑'], en: ['Video generation', 'Video editing'] },
    description: '用于视频生成与编辑，包含在默认模型列表中。',
    descriptionEn: 'Used for video generation and editing. Included in the default model list.',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'connection-test',
    features: {
      zh: ['思考 LOW–XHIGH', '最高输出 65,536', '手动添加'],
      en: ['LOW–XHIGH thinking', 'Up to 65,536 output tokens', 'Manual addition'],
    },
    description: '保留在 Gemini 连接测试列表中，不在默认聊天模型列表中；已有会话仍可继续使用。',
    descriptionEn:
      'Available in Gemini connection tests but omitted from the default chat-model list; existing sessions can keep using it.',
  },
  {
    id: 'gemini-helium',
    name: 'Gemini 4 Helium',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'default',
    features: {
      zh: ['思考 MINIMAL–XHIGH', '最高输出 65,536', '工具调用'],
      en: ['MINIMAL–XHIGH thinking', 'Up to 65,536 output tokens', 'Tool use'],
    },
    description: '新会话的默认模型，包含在默认模型列表中，支持 Minimal 到 XHigh 五档思考等级。',
    descriptionEn:
      'The default model for new chats and included in the default model list, with five thinking levels from Minimal through XHigh.',
  },
  {
    id: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'default',
    features: { zh: ['思考等级', '工具调用'], en: ['Thinking levels', 'Tool use'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'default',
    features: { zh: ['思考 LOW–XHIGH', '工具调用'], en: ['LOW–XHIGH thinking', 'Tool use'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemini-4-argon',
    name: 'Gemini 4 Argon',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'manual',
    features: {
      zh: ['思考等级', '工具调用', '已弃用：2026-12-15 起转 Carbon'],
      en: ['Thinking levels', 'Tool use', 'Deprecated: routes to Carbon from Dec 15, 2026'],
    },
    description:
      '应用支持该模型 ID，但新安装时不会加入默认模型列表。Google 已弃用该模型，自 2026 年 12 月 15 日起，请求自动转到 `gemini-4-carbon` 并按 Carbon 费率计费。',
    descriptionEn:
      'The app recognizes this model ID, but does not add it to the default list. Google has deprecated this model: from December 15, 2026, requests route to `gemini-4-carbon` at Carbon rates.',
  },
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'connection-test',
    features: { zh: ['思考 LOW–HIGH', '工具调用'], en: ['LOW–HIGH thinking', 'Tool use'] },
    description: '保留在 Gemini 连接测试列表中，不在默认聊天模型列表中。',
    descriptionEn: 'Available in Gemini connection tests, but omitted from the default chat-model list.',
  },
  {
    id: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'manual',
    features: { zh: ['思考等级', '工具调用'], en: ['Thinking levels', 'Tool use'] },
    description: '模型目录保留该模型信息，可手动添加；它不在默认模型列表中。',
    descriptionEn: 'The model catalog retains this ID for manual addition. It is not in the default list.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'connection-test',
    features: {
      zh: ['支持 Minimal', '默认思考翻译模型'],
      en: ['Minimal thinking', 'Default thought-translation model'],
    },
    description: '可用于 Gemini 连接测试，也是思考内容翻译的默认模型。',
    descriptionEn: 'Available in Gemini connection tests and used by default for thought translation.',
  },
  {
    id: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro',
    category: 'core',
    contextWindow: 1_048_576,
    availability: 'connection-test',
    features: { zh: ['思考等级', '工具调用'], en: ['Thinking levels', 'Tool use'] },
    description: '可用于 Gemini 连接测试，不在默认聊天模型列表中。',
    descriptionEn: 'Available in Gemini connection tests, but omitted from the default chat-model list.',
  },
  {
    id: 'gemini-4-live',
    name: 'Gemini 4 Live',
    category: 'live',
    contextWindow: 131_072,
    availability: 'default',
    features: { zh: ['实时音视频', '思考等级'], en: ['Live audio and video', 'Thinking levels'] },
    description: '包含在默认模型列表中，用于 Gemini Live 实时交互。',
    descriptionEn: 'Included in the default model list for Gemini Live interactions.',
  },
  {
    id: 'gemini-live-1',
    name: 'Gemini Live 1',
    category: 'live',
    contextWindow: 131_072,
    availability: 'default',
    features: {
      zh: ['实时音视频', '思考等级', '工具调用'],
      en: ['Live audio and video', 'Thinking levels', 'Tool use'],
    },
    description: '包含在默认模型列表中，可通过现有 BidiGenerateContent Live API 使用。',
    descriptionEn:
      'Included in the default model list and available through the existing BidiGenerateContent Live API.',
  },
  {
    id: 'gemini-4-live-translate',
    name: 'Gemini 4 Live Translate',
    category: 'live',
    contextWindow: 16_384,
    availability: 'default',
    features: { zh: ['实时语音翻译'], en: ['Live speech translation'] },
    description: '包含在默认模型列表中的实时语音翻译端点。',
    descriptionEn: 'A live speech-translation endpoint included in the default model list.',
  },
  {
    id: 'gemini-3.8-live',
    name: 'Gemini 3.8 Live',
    category: 'live',
    contextWindow: 131_072,
    availability: 'manual',
    features: { zh: ['实时音视频', '工具调用'], en: ['Live audio and video', 'Tool use'] },
    description: '应用识别该端点，但新安装时不会加入默认模型列表。',
    descriptionEn: 'The app recognizes this endpoint, but does not add it to the default list.',
  },
  {
    id: 'gemini-3.8-live-extended-thinking',
    name: 'Gemini 3.8 Live Extended Thinking',
    category: 'live',
    contextWindow: 131_072,
    availability: 'manual',
    features: { zh: ['实时音视频', '扩展思考'], en: ['Live audio and video', 'Extended thinking'] },
    description: '应用识别该端点，但新安装时不会加入默认模型列表。',
    descriptionEn: 'The app recognizes this endpoint, but does not add it to the default list.',
  },
  {
    id: 'gemini-3.5-live-translate-preview',
    name: 'Gemini 3.5 Live Translate',
    category: 'live',
    contextWindow: 16_384,
    availability: 'manual',
    features: { zh: ['实时语音翻译'], en: ['Live speech translation'] },
    description: '应用识别该预览端点，但新安装时不会加入默认模型列表。',
    descriptionEn: 'The app recognizes this preview endpoint, but does not add it to the default list.',
  },
  {
    id: 'gemini-robotics-er-2-preview',
    name: 'Gemini Robotics-ER 2',
    category: 'special',
    contextWindow: 131_072,
    availability: 'default',
    features: { zh: ['具身与空间推理', '工具调用'], en: ['Embodied and spatial reasoning', 'Tool use'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemini-robotics-er-2-streaming-preview',
    name: 'Gemini Robotics-ER 2 Streaming',
    category: 'special',
    availability: 'default',
    features: { zh: ['实时流式专用端点'], en: ['Dedicated streaming endpoint'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemini-decision-1',
    name: 'Gemini Decision 1',
    category: 'special',
    availability: 'default',
    features: { zh: ['专用模型'], en: ['Specialized model'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemini-decision-2',
    name: 'Gemini Decision 2',
    category: 'special',
    contextWindow: 262_144,
    availability: 'default',
    features: { zh: ['专用模型', '零输出 token'], en: ['Specialized model', 'Zero output tokens'] },
    description: '包含在默认模型列表中，使用 Decisions API 返回分类与评分结果。',
    descriptionEn: 'Included in the default model list and uses the Decisions API for classification and scoring.',
  },
  {
    id: 'deep-research-preview-04-2026',
    name: 'Deep Research',
    category: 'special',
    availability: 'default',
    features: { zh: ['研究专用模型'], en: ['Research model'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'deep-research-max-preview-04-2026',
    name: 'Deep Research Max',
    category: 'special',
    availability: 'default',
    features: { zh: ['研究专用模型'], en: ['Research model'] },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemma-4-31b-it',
    name: 'Gemma 4 31B IT',
    category: 'core',
    contextWindow: 256_000,
    availability: 'default',
    features: {
      zh: ['指令微调', '视觉输入', '思考等级'],
      en: ['Instruction-tuned', 'Vision input', 'Thinking levels'],
    },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemma-4-26b-a4b-it',
    name: 'Gemma 4 26B A4B IT',
    category: 'core',
    contextWindow: 256_000,
    availability: 'default',
    features: {
      zh: ['稀疏激活', '视觉输入', '思考等级'],
      en: ['Sparse activation', 'Vision input', 'Thinking levels'],
    },
    description: '包含在默认模型列表中。',
    descriptionEn: 'Included in the default model list.',
  },
  {
    id: 'gemini-transcribe-1',
    name: 'Gemini Transcribe 1',
    category: 'media',
    contextWindow: 1_048_576,
    availability: 'default',
    features: { zh: ['音频转写'], en: ['Audio transcription'] },
    description: '应用默认的音频转写模型。',
    descriptionEn: 'The app default model for audio transcription.',
  },
  {
    id: 'gemini-transcribe-live-1',
    name: 'Gemini Transcribe Live 1',
    category: 'live',
    contextWindow: 32_768,
    availability: 'default',
    features: { zh: ['实时音频转写'], en: ['Live audio transcription'] },
    description: '包含在默认模型列表中的实时转写端点。',
    descriptionEn: 'A live transcription endpoint included in the default model list.',
  },
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    category: 'media',
    contextWindow: 8_192,
    availability: 'default',
    features: { zh: ['语音合成'], en: ['Text-to-speech'] },
    description: '应用默认的语音合成模型。',
    descriptionEn: 'The app default model for text-to-speech.',
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash-Lite TTS',
    category: 'media',
    contextWindow: 8_192,
    availability: 'default',
    features: { zh: ['语音合成'], en: ['Text-to-speech'] },
    description: '作为轻量选项，包含在默认模型列表中。',
    descriptionEn: 'A lightweight option included in the default model list.',
  },
  {
    id: 'lyria-4',
    name: 'Lyria 4',
    category: 'media',
    availability: 'default',
    features: { zh: ['音乐生成'], en: ['Music generation'] },
    description: '包含在默认模型列表中的音乐生成模型。',
    descriptionEn: 'A music-generation model included in the default model list.',
  },
  {
    id: 'lyria-3.5',
    name: 'Lyria 3.5',
    category: 'media',
    availability: 'manual',
    features: { zh: ['音乐生成'], en: ['Music generation'] },
    description: '可手动添加的音乐生成模型。',
    descriptionEn: 'A music-generation model you can add manually.',
  },
  {
    id: 'lyria-3-clip-preview',
    name: 'Lyria 3 Clip',
    category: 'media',
    availability: 'manual',
    features: { zh: ['音乐生成'], en: ['Music generation'] },
    description: '可手动添加的音乐生成模型。',
    descriptionEn: 'A music-generation model you can add manually.',
  },
  {
    id: 'lyria-3-pro-preview',
    name: 'Lyria 3 Pro',
    category: 'media',
    availability: 'manual',
    features: { zh: ['音乐生成'], en: ['Music generation'] },
    description: '可手动添加的音乐生成模型。',
    descriptionEn: 'A music-generation model you can add manually.',
  },
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    category: 'media',
    contextWindow: 131_072,
    availability: 'default',
    features: { zh: ['图像生成', '图像输入', '思考等级'], en: ['Image generation', 'Vision input', 'Thinking levels'] },
    description: '默认生图模型列表中的最新选项。',
    descriptionEn: 'The newest option in the default image-generation model list.',
  },
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    category: 'media',
    contextWindow: 65_536,
    availability: 'default',
    features: { zh: ['图像生成', '图像输入', '思考等级'], en: ['Image generation', 'Vision input', 'Thinking levels'] },
    description: '包含在默认生图模型列表中。',
    descriptionEn: 'Included in the default image-generation model list.',
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana 2 Lite',
    category: 'media',
    contextWindow: 65_536,
    availability: 'default',
    features: { zh: ['图像生成', '轻量选项'], en: ['Image generation', 'Lightweight option'] },
    description: '包含在默认生图模型列表中。',
    descriptionEn: 'Included in the default image-generation model list.',
  },
  {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    category: 'media',
    contextWindow: 131_072,
    availability: 'manual',
    features: { zh: ['图像生成', '图像输入'], en: ['Image generation', 'Vision input'] },
    description: '应用保留该图像模型的支持信息，但新安装时不会加入默认生图列表。',
    descriptionEn: 'The app retains this image model, but does not add it to the default image list.',
  },
];

export const ModelBadgeList: React.FC<ModelBadgeListProps> = ({ locale = 'zh' }) => {
  const isEn = locale === 'en';
  const [filter, setFilter] = useState<'all' | ModelInfo['category']>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const availabilityLabels = {
    default: isEn ? 'Default list' : '默认可选',
    'connection-test': isEn ? 'Connection test' : '连接测试',
    manual: isEn ? 'Add manually' : '手动添加',
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const filtered = MODELS.filter((m) => {
    const matchesCategory = filter === 'all' || m.category === filter;
    const q = query.toLowerCase().trim();
    const matchesQuery =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      (isEn ? m.descriptionEn || m.description : m.description).toLowerCase().includes(q) ||
      m.features[isEn ? 'en' : 'zh'].some((feature) => feature.toLowerCase().includes(q));
    return matchesCategory && matchesQuery;
  });

  return (
    <div className="interactive-widget-box not-content" style={{ fontFamily: 'sans-serif' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '14px',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Bot size={18} color="#8b5cf6" />
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: 'var(--sl-color-white)' }}>
            {isEn ? 'Native model support in AMC' : 'AMC 原生模型支持情况'}
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '4px' }}>
          {(
            [
              { id: 'all', label: isEn ? 'All' : '全部' },
              { id: 'core', label: isEn ? 'Chat' : '核心对话' },
              { id: 'live', label: isEn ? 'Live Audio/Video' : '实时音视频' },
              { id: 'media', label: isEn ? 'Image, Audio & Video' : '图像、音频与视频' },
              { id: 'special', label: isEn ? 'Special' : '专用端点' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: filter === item.id ? '#8b5cf6' : 'var(--sl-color-hairline)',
                background: filter === item.id ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                color: filter === item.id ? '#c4b5fd' : 'var(--sl-color-gray-3)',
                cursor: 'pointer',
                fontSize: '0.75rem',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: '12px' }}>
        <Search size={16} color="var(--sl-color-gray-4)" style={{ position: 'absolute', left: '10px', top: '10px' }} />
        <input
          type="text"
          placeholder={
            isEn
              ? 'Search model name, model ID, or capability tags...'
              : '搜索模型名称、ID 或能力特性 (如 flash, 思考, live)...'
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 12px 8px 34px',
            borderRadius: '6px',
            border: '1px solid var(--sl-color-hairline)',
            background: 'rgba(0,0,0,0.3)',
            color: 'var(--sl-color-white)',
            fontSize: '0.85rem',
            boxSizing: 'border-box',
          }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
        {filtered.map((model) => (
          <div
            key={model.id}
            style={{
              background: '#060913',
              border: '1px solid var(--sl-color-hairline)',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px 8px',
              }}
            >
              <span style={{ minWidth: 0, fontWeight: 600, color: 'var(--sl-color-white)', fontSize: '0.9rem' }}>
                {model.name}
              </span>
              <span
                style={{
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                  fontSize: '0.65rem',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: 'rgba(139, 92, 246, 0.2)',
                  color: '#c4b5fd',
                  border: '1px solid rgba(139, 92, 246, 0.4)',
                  fontWeight: 600,
                }}
              >
                {availabilityLabels[model.availability]}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#38bdf8' }}>{model.id}</span>
              <button
                type="button"
                onClick={() => handleCopyId(model.id)}
                title={isEn ? 'Copy Model ID' : '复制模型 ID'}
                style={{
                  border: 'none',
                  background: copiedId === model.id ? 'rgba(74, 222, 128, 0.15)' : 'rgba(255, 255, 255, 0.06)',
                  color: copiedId === model.id ? '#4ade80' : 'var(--sl-color-gray-4)',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  padding: '2px 5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '0.68rem',
                }}
              >
                {copiedId === model.id ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedId === model.id ? (isEn ? 'Copied' : '已复制') : isEn ? 'Copy' : '复制'}</span>
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--sl-color-gray-3)', lineHeight: 1.4 }}>
              {isEn ? model.descriptionEn || model.description : model.description}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: 'auto', paddingTop: '4px' }}>
              {model.contextWindow && (
                <span
                  style={{
                    fontSize: '0.7rem',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: 'var(--sl-color-gray-2)',
                    border: '1px solid var(--sl-color-hairline)',
                  }}
                >
                  {isEn ? 'Context' : '上下文'} {model.contextWindow.toLocaleString('en-US')} tokens
                </span>
              )}
              {model.features[isEn ? 'en' : 'zh'].map((feat) => (
                <span
                  key={feat}
                  style={{
                    fontSize: '0.7rem',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: 'rgba(6, 182, 212, 0.08)',
                    color: '#67e8f9',
                    border: '1px solid rgba(6, 182, 212, 0.2)',
                  }}
                >
                  {feat}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
