export const OPEN_UI_FENCE_LANGUAGE = 'openui-lang';
export const LIVE_UI_PROMPT_MARKER = '[LiveUI Inline Protocol]';

export const isOpenUiCustomPrompt = (customPrompt?: string) =>
  Boolean(customPrompt && customPrompt.includes(OPEN_UI_FENCE_LANGUAGE));

export const isRetiredHtmlReply = (format?: string) => format === 'live-html';
