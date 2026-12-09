import { LOCAL_PYTHON_SYSTEM_PROMPT } from './localPython';
import { LIVE_UI_PROMPT_MARKER } from '@/utils/live-ui/openUiProtocol';
import type { TaskSuggestionMode } from '@/types';

import type { SupportedLanguage } from '@/i18n/languageRegistry';

export const LIVE_ARTIFACTS_PROMPT_MARKERS = [LIVE_UI_PROMPT_MARKER];
export const BBOX_PROMPT_MARKER = '**任务：** 请作为一位计算机视觉专家';
export const HD_GUIDE_PROMPT_MARKER = '### 系统提示词：高清引导标注专家';
export const TASK_SUGGESTION_PROMPT_MARKER = '[Task Directive';

export const isBboxSystemInstruction = (instruction?: string | null) =>
  !!instruction && instruction.includes(BBOX_PROMPT_MARKER);

export const isHdGuideSystemInstruction = (instruction?: string | null) =>
  !!instruction && instruction.includes(HD_GUIDE_PROMPT_MARKER);

export const isTaskSuggestionSystemInstruction = (instruction?: string | null) =>
  !!instruction && instruction.includes(TASK_SUGGESTION_PROMPT_MARKER);

export const loadOpenUiSystemPrompt = async () => (await import('./openUi')).OPEN_UI_SYSTEM_PROMPT;

export const loadDeepSearchSystemPrompt = async () => (await import('./deepSearch')).DEEP_SEARCH_SYSTEM_PROMPT;

export const loadLocalPythonSystemPrompt = async () => LOCAL_PYTHON_SYSTEM_PROMPT;

export const loadBboxSystemPrompt = async () => (await import('./vision')).BBOX_SYSTEM_PROMPT;

export const loadHdGuideSystemPrompt = async () => (await import('./vision')).HD_GUIDE_SYSTEM_PROMPT;

export const loadTaskSuggestionSystemPrompt = async (
  mode: TaskSuggestionMode,
  language: SupportedLanguage = 'en',
): Promise<string> => {
  const { messagesTranslations } = await import('@/i18n/translations/messages');
  const descKeyMap: Record<TaskSuggestionMode, keyof typeof messagesTranslations> = {
    translate: 'suggestionTranslateDesc',
    ocr: 'suggestionOcrDesc',
    asr: 'suggestionAsrDesc',
    srt: 'suggestionSrtDesc',
    explain: 'suggestionExplainDesc',
    summarize: 'suggestionSummarizeDesc',
  };
  const titleKeyMap: Record<TaskSuggestionMode, keyof typeof messagesTranslations> = {
    translate: 'suggestionTranslateTitle',
    ocr: 'suggestionOcrTitle',
    asr: 'suggestionAsrTitle',
    srt: 'suggestionSrtTitle',
    explain: 'suggestionExplainTitle',
    summarize: 'suggestionSummarizeTitle',
  };
  const descTranslations = messagesTranslations[descKeyMap[mode]];
  const titleTranslations = messagesTranslations[titleKeyMap[mode]];
  const desc = (descTranslations as Record<string, string>)[language] ?? descTranslations.en;
  const title = (titleTranslations as Record<string, string>)[language] ?? titleTranslations.en;

  return `[Task Directive - ${mode}]\n### ${title}\n${desc}`;
};
