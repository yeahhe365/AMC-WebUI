import type { ChatSettings, ThinkingLevel } from '@/types';
import {
  getModelCapabilities,
  isGeminiHeliumModel,
  isModernGeminiLiveModel,
  isNanoBananaImageModel,
} from './modelCapabilities';

export const THINKING_LEVEL_LABEL_KEYS = {
  NONE: 'thinkingLevelNone',
  MINIMAL: 'thinkingLevelMinimal',
  LOW: 'thinkingLevelLow',
  MEDIUM: 'thinkingLevelMedium',
  HIGH: 'thinkingLevelHigh',
  XHIGH: 'thinkingLevelXHigh',
  MAX: 'thinkingLevelMax',
} as const satisfies Record<ThinkingLevel, string>;

export const getGeminiThinkingLevels = (
  modelId: string,
  capabilities = getModelCapabilities(modelId),
): ThinkingLevel[] => {
  if (!capabilities.supportsThinkingLevel) return [];
  if (capabilities.isGemmaModel || capabilities.isGemini31FlashImageModel) return ['MINIMAL', 'HIGH'];
  if (isNanoBananaImageModel(modelId)) return ['MINIMAL', 'MEDIUM', 'HIGH'];
  if (isModernGeminiLiveModel(modelId)) return ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'];
  if (capabilities.isGemini38LiveModel && !capabilities.isGemini38LiveExtendedThinkingModel) return [];
  if (isGeminiHeliumModel(modelId)) return ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH', 'XHIGH'];
  if (modelId.toLowerCase().includes('gemini-4-hydrogen') || modelId.toLowerCase().includes('gemini-4-neon')) {
    return ['LOW', 'MEDIUM', 'HIGH', 'XHIGH'];
  }
  return capabilities.supportsMinimalThinkingLevel ? ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'] : ['LOW', 'MEDIUM', 'HIGH'];
};

export const resolveChatThinkingLevel = (
  settings: Pick<ChatSettings, 'thinkingLevel' | 'thinkingLevelOverride'>,
  modelDefault?: ThinkingLevel,
): ThinkingLevel | undefined =>
  settings.thinkingLevelOverride && settings.thinkingLevel !== undefined
    ? settings.thinkingLevel
    : (modelDefault ?? settings.thinkingLevel);

export const resolveGemmaThinkingLevel = (level: ThinkingLevel | undefined, showThoughts: boolean): ThinkingLevel =>
  level === 'HIGH' || level === 'MINIMAL' ? level : showThoughts ? 'HIGH' : 'MINIMAL';
