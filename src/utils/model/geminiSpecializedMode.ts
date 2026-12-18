import { normalizeModelId } from './modelId';

export type GeminiSpecializedMode = 'decision' | 'research' | 'robotics-streaming';

export const getGeminiSpecializedMode = (modelId: string): GeminiSpecializedMode | undefined => {
  switch (normalizeModelId(modelId).toLowerCase()) {
    case 'gemini-decision-1':
    case 'gemini-decision-2':
      return 'decision';
    case 'deep-research-preview-04-2026':
    case 'deep-research-max-preview-04-2026':
      return 'research';
    case 'gemini-robotics-er-2-streaming-preview':
      return 'robotics-streaming';
    default:
      return undefined;
  }
};
