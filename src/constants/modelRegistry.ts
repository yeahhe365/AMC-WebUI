import type { ModelOption } from '@/types';
import {
  DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID,
  DEFAULT_TRANSCRIPTION_MODEL_ID,
  ROBOTICS_MODEL,
} from './modelConfiguration';
import { KNOWN_MODELS_CATALOG } from '@/utils/model/knownModelsCatalog';

type ModelRegistryGroup =
  'defaultPinned' | 'tts' | 'image' | 'liveArtifacts' | 'connectionTest' | 'transcription' | 'liveTranslate';

interface RegisteredModel {
  id: string;
  name: string;
  groups: ModelRegistryGroup[];
  groupLabels?: Partial<Record<ModelRegistryGroup, string>>;
}

const MODEL_REGISTRY: RegisteredModel[] = [
  {
    id: 'gemini-omni-1.2-flash',
    name: 'Gemini Omni 1.2 Flash',
    groups: ['defaultPinned'],
  },
  {
    id: DEFAULT_TRANSCRIPTION_MODEL_ID,
    name: 'Gemini Transcribe 1',
    groups: ['defaultPinned', 'transcription'],
  },
  {
    id: DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID,
    name: 'Gemini Transcribe Live 1',
    groups: ['defaultPinned'],
  },
  {
    // Retained for existing sessions, connection tests, and manual addition, but
    // no longer seeded into the default chat model list.
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    groups: ['liveArtifacts', 'connectionTest'],
  },
  {
    id: 'gemini-helium',
    name: 'Gemini 4 Helium',
    groups: ['defaultPinned', 'liveArtifacts', 'connectionTest'],
  },
  {
    id: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    groups: ['defaultPinned', 'liveArtifacts', 'connectionTest'],
    groupLabels: {
      liveArtifacts: 'Gemini 4 Carbon',
      connectionTest: 'Gemini 4 Carbon',
    },
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    groups: ['defaultPinned', 'liveArtifacts', 'connectionTest'],
  },
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    groups: ['connectionTest'],
  },
  {
    id: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    groups: [],
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    groups: ['liveArtifacts', 'connectionTest'],
    groupLabels: {
      liveArtifacts: 'Gemini 3.5 Flash-Lite',
      connectionTest: 'Gemini 3.5 Flash-Lite',
    },
  },
  {
    id: 'gemini-4-live',
    name: 'Gemini 4 Live',
    groups: ['defaultPinned'],
  },
  {
    id: 'gemini-live-1',
    name: 'Gemini Live 1',
    groups: ['defaultPinned'],
  },
  {
    id: 'gemini-4-live-translate',
    name: 'Gemini 4 Live Translate',
    groups: ['defaultPinned'],
  },
  {
    id: 'gemini-3.8-live',
    name: 'Gemini 3.8 Live',
    groups: [],
  },
  {
    id: 'gemini-3.8-live-extended-thinking',
    name: 'Gemini 3.8 Live Extended Thinking',
    groups: [],
  },
  {
    id: 'gemini-3.5-live-translate-preview',
    name: 'Gemini 3.5 Live Translate',
    groups: [],
  },
  {
    id: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro',
    groups: ['liveArtifacts', 'connectionTest'],
    groupLabels: {
      liveArtifacts: 'Gemini 3.1 Pro',
      connectionTest: 'Gemini 3.1 Pro',
    },
  },
  {
    id: ROBOTICS_MODEL,
    name: 'Gemini Robotics-ER 2',
    groups: ['defaultPinned', 'liveArtifacts', 'connectionTest'],
    groupLabels: {
      liveArtifacts: 'Gemini Robotics-ER 2',
      connectionTest: 'Gemini Robotics-ER 2',
    },
  },
  {
    id: 'gemini-robotics-er-2-streaming-preview',
    name: 'Gemini Robotics-ER 2 Streaming',
    groups: ['defaultPinned'],
  },
  {
    id: 'gemini-decision-1',
    name: 'Gemini Decision 1',
    groups: ['defaultPinned'],
  },
  {
    id: 'gemini-decision-2',
    name: 'Gemini Decision 2',
    groups: ['defaultPinned'],
  },
  {
    id: 'deep-research-preview-04-2026',
    name: 'Deep Research',
    groups: ['defaultPinned'],
  },
  {
    id: 'deep-research-max-preview-04-2026',
    name: 'Deep Research Max',
    groups: ['defaultPinned'],
  },
  {
    id: 'gemma-4-31b-it',
    name: 'Gemma 4 31B IT',
    groups: ['defaultPinned', 'liveArtifacts', 'connectionTest'],
  },
  {
    id: 'gemma-4-26b-a4b-it',
    name: 'Gemma 4 26B A4B IT',
    groups: ['defaultPinned', 'liveArtifacts', 'connectionTest'],
  },
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    groups: ['tts'],
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash-Lite TTS',
    groups: ['tts'],
  },
  {
    id: 'lyria-4',
    name: 'Lyria 4',
    groups: ['defaultPinned'],
  },
  {
    id: 'lyria-3.5',
    name: 'Lyria 3.5',
    groups: [],
  },
  {
    id: 'lyria-3-clip-preview',
    name: 'Lyria 3 Clip',
    groups: [],
  },
  {
    id: 'lyria-3-pro-preview',
    name: 'Lyria 3 Pro',
    groups: [],
  },
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    groups: ['image'],
  },
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    groups: ['image'],
  },
  {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    groups: [],
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana 2 Lite',
    groups: ['image'],
  },
];

const getRegisteredModels = (group: ModelRegistryGroup) =>
  MODEL_REGISTRY.filter((model) => model.groups.includes(group));

export const getModelOptionsForGroup = (group: ModelRegistryGroup, options: { pinned?: boolean } = {}): ModelOption[] =>
  getRegisteredModels(group).map((model) => {
    const catalogEntry = KNOWN_MODELS_CATALOG[model.id];
    return {
      id: model.id,
      name: model.groupLabels?.[group] || model.name,
      ...(catalogEntry?.contextWindow ? { contextWindow: catalogEntry.contextWindow } : {}),
      ...(catalogEntry?.capabilities ? { capabilities: catalogEntry.capabilities } : {}),
      ...(options.pinned !== undefined ? { isPinned: options.pinned } : {}),
    };
  });

export const getRegisteredModelName = (modelId: string): string | undefined => {
  const normalized = modelId.replace(/^models\//, '');
  return MODEL_REGISTRY.find((model) => model.id === normalized)?.name;
};
